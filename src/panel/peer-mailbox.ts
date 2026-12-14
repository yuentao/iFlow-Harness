/**
 * 同伴信箱（peer mailbox）—— 阶段 1：发送 + 落信箱 + 宿主注入工具。
 *
 * 子会话之间互发「事实 / 问题」：一个宿主内进程 loopback MCP server，只暴露
 * `peer_send`。消息按**收件人 id 一个文件**写进扩展存储（不是用户仓库），
 * 原子写、每收件人 seq 单调、messageId 幂等去重、落盘前 redact。
 *
 * 本阶段（阶段 2）新增**宿主侧**读取 / 标记投递 / ack API：子会话在启动时由
 * 宿主把待投递消息注入任务书，会话正常完成后才 ack；失败 / 重试保留待投递，
 * 让同一批消息在下一尝试重投。**刻意不做**运行中实时推送、未读角标与任何
 * webview 消息改动（那是 B 案）。
 *
 * 传输按 `web-search-mcp.ts` 的 loopback 惯例：仅绑 127.0.0.1、随机端口、
 * 每个请求用 header 携带的 token 鉴权（绝不记日志）。收发双方身份由 token
 * 关联：宿主为每个子会话注册一个 token → fromId 映射（见 registerSender），
 * 这样服务端能可靠地排除「自己」与主会话，而不是信任调用方自报的 id。
 *
 * 零 vscode 依赖，node:http + fs 即可单测。
 */

import { createHash, randomUUID } from "node:crypto";
import { existsSync } from "node:fs";
import { mkdir, readFile, rename, rm, writeFile } from "node:fs/promises";
import { createServer, type IncomingMessage, type Server, type ServerResponse } from "node:http";
import type { Socket } from "node:net";
import path from "node:path";
import { redactSecrets } from "../../shared/redact.js";
import { isTerminalSuperStatus, type SuperStatus } from "../../shared/super-agent.js";
import { JsonRpcErrorCode, errorMessage } from "../acp/jsonrpc.js";
import type { McpServerRemote } from "../acp/protocol.js";

// --- 对外契约常量 -----------------------------------------------------------

/** 在 `--allowed-mcp-server-names`、`session/new.mcpServers` 与子进程白名单里用的名字。 */
export const PEER_SEND_MCP_SERVER_NAME = "iflow-peer-mailbox";
/** 携带 token 的 header；与 broker / web-search 的 header 刻意区分，避免混淆。 */
export const PEER_SEND_MCP_TOKEN_HEADER = "x-iflow-peer-token";
/** 唯一工具名。 */
export const PEER_SEND_TOOL_NAME = "peer_send";

const SERVER_VERSION = "1.0.0";
const DEFAULT_PROTOCOL_VERSION = "2025-06-18";
const SUPPORTED_PROTOCOL_VERSIONS = new Set([
  DEFAULT_PROTOCOL_VERSION,
  "2025-03-26",
  "2025-03-05",
  "2024-11-05",
  "2024-10-07",
]);
const MAX_REQUEST_BODY_BYTES = 8 * 1024 * 1024;

/** 单条 body 上限（字符）。 */
export const MAX_PEER_BODY_CHARS = 2000;
/** 单个收件人「待投递」总量上限（字符）——阶段 1 没有投递，故等于信箱里所有 body 之和。 */
export const MAX_PEER_RECIPIENT_PENDING_CHARS = 8000;
/** 单个信箱文件大小上限（字节）——防止一条收件人信箱无限膨胀。 */
export const MAX_PEER_MAILBOX_BYTES = 512 * 1024;

/** 信箱文件版本。 */
const MAILBOX_VERSION = 1;

// --- 存储 -------------------------------------------------------------------

/** 一封信（信封）。 */
export interface PeerEnvelope {
  /** 幂等键（调用方可传，缺省由服务端生成）。 */
  messageId: string;
  /** 发件子会话 id（由 token 反查，不接受调用方自报）。 */
  fromId: string;
  /** 收件子会话 id。 */
  toId: string;
  /** 该收件人内单调递增（从 1 起）。 */
  seq: number;
  /** 发送时刻（epoch ms）。 */
  ts: number;
  /** 已 redact 的正文。 */
  body: string;
  /** 本尝试已把该消息注入任务书（attempt 号 + 时间）；失败重试时会被下一 attempt 覆盖并重投。 */
  delivery?: { attempt: number; at: number };
  /** 会话正常完成后确认（幂等）；ack 过的消息不再待投递。 */
  ack?: { attempt: number; at: number };
}

interface PeerMailboxFile {
  version: number;
  envelopes: PeerEnvelope[];
}

/** 信箱专用目录（扩展存储下 `super-sessions/peer-mailbox/`）。 */
export function peerMailboxDir(baseDir: string): string {
  return path.join(baseDir, "super-sessions", "peer-mailbox");
}

/**
 * 按收件人 id 的单射文件名（与 `super-store.ts` 同纪律）：
 * 安全字符原样保留；否则折叠特殊字符并追加 id 的短 hash，避免跨 id 撞名。
 */
export function peerMailboxFileName(toId: string): string {
  const safe = toId.replace(/[^A-Za-z0-9_-]/g, "-");
  if (safe === toId) return `${safe}.json`;
  const hash = createHash("sha256").update(toId).digest("hex").slice(0, 8);
  return `${safe}-${hash}.json`;
}

function mailboxPath(baseDir: string, toId: string): string {
  return path.join(peerMailboxDir(baseDir), peerMailboxFileName(toId));
}

/** 每个信箱文件的「读-改-写」串行链：并发发送同一收件人也不能丢 seq / 复写。 */
const mailboxChains = new Map<string, Promise<void>>();

async function withMailboxChain<T>(key: string, fn: () => Promise<T>): Promise<T> {
  const previous = mailboxChains.get(key) ?? Promise.resolve();
  const run = previous.then(() => fn());
  // 链里存吞掉错误的版本：一次写失败不能让后续发送全部卡死。
  const settled = run.then(() => undefined, () => undefined);
  mailboxChains.set(key, settled);
  try {
    return await run;
  } finally {
    if (mailboxChains.get(key) === settled) mailboxChains.delete(key);
  }
}

/** 读一个收件人的信箱；读不出来（不存在 / 损坏 / 版本不符）一律当空信箱。 */
export async function readPeerMailbox(baseDir: string, toId: string): Promise<PeerEnvelope[]> {
  try {
    const raw = await readFile(mailboxPath(baseDir, toId), "utf8");
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object") return [];
    const file = parsed as PeerMailboxFile;
    if (file.version !== MAILBOX_VERSION || !Array.isArray(file.envelopes)) return [];
    return file.envelopes.filter(
      (env): env is PeerEnvelope =>
        !!env &&
        typeof env === "object" &&
        typeof env.messageId === "string" &&
        typeof env.fromId === "string" &&
        typeof env.toId === "string" &&
        typeof env.seq === "number" &&
        typeof env.ts === "number" &&
        typeof env.body === "string",
    );
  } catch {
    return [];
  }
}

/** 一次原子写：唯一临时文件 → rename 覆盖。 */
async function writeMailboxFile(target: string, payload: string): Promise<void> {
  await mkdir(path.dirname(target), { recursive: true });
  const tmp = `${target}.${process.pid.toString(36)}-${randomUUID().slice(0, 8)}.tmp`;
  try {
    await writeFile(tmp, payload, "utf8");
    await rename(tmp, target);
  } catch (error) {
    await rm(tmp, { force: true }).catch(() => undefined);
    throw error;
  }
}

export type PeerAppendResult =
  | { ok: true; envelope: PeerEnvelope; deduplicated: boolean }
  | { ok: false; reason: string };

export interface PeerAppendInput {
  messageId: string;
  fromId: string;
  toId: string;
  body: string;
  ts?: number;
}

/**
 * 追加一封信到收件人信箱。校验 body、幂等、seq、总量与文件大小；落盘前 redact。
 * 整个读-改-写在同一收件人的串行链内完成，保证 seq 单调且不丢更新。
 */
export async function appendPeerMessage(baseDir: string, input: PeerAppendInput): Promise<PeerAppendResult> {
  if (typeof input.body !== "string" || input.body.trim() === "") {
    return { ok: false, reason: "body must be a non-empty string" };
  }
  if (input.body.length > MAX_PEER_BODY_CHARS) {
    return {
      ok: false,
      reason: `body exceeds ${MAX_PEER_BODY_CHARS} characters (got ${input.body.length})`,
    };
  }
  const target = mailboxPath(baseDir, input.toId);
  return withMailboxChain(target, async () => {
    const envelopes = await readPeerMailbox(baseDir, input.toId);
    const existing = envelopes.find((env) => env.messageId === input.messageId);
    if (existing) return { ok: true, envelope: existing, deduplicated: true };

    const pending = envelopes.reduce((sum, env) => sum + env.body.length, 0) + input.body.length;
    if (pending > MAX_PEER_RECIPIENT_PENDING_CHARS) {
      return {
        ok: false,
        reason: `recipient ${input.toId} pending total exceeds ${MAX_PEER_RECIPIENT_PENDING_CHARS} characters (got ${pending})`,
      };
    }

    const seq = (envelopes.reduce((max, env) => Math.max(max, env.seq), 0) ?? 0) + 1;
    const envelope: PeerEnvelope = {
      messageId: input.messageId,
      fromId: input.fromId,
      toId: input.toId,
      seq,
      ts: typeof input.ts === "number" ? input.ts : Date.now(),
      body: redactSecrets(input.body),
    };
    const next = [...envelopes, envelope];
    const payload = JSON.stringify({ version: MAILBOX_VERSION, envelopes: next } satisfies PeerMailboxFile);
    if (Buffer.byteLength(payload, "utf8") > MAX_PEER_MAILBOX_BYTES) {
      return {
        ok: false,
        reason: `recipient ${input.toId} mailbox exceeds ${MAX_PEER_MAILBOX_BYTES} bytes`,
      };
    }
    // 目标可能被删除 / GC，跳过 len==0 的写没有意义：这里永远真写。
    await writeMailboxFile(target, payload);
    return { ok: true, envelope, deduplicated: false };
  });
}

// --- 读取 / 标记投递 / 确认（阶段 2：宿主侧，子会话仍只有 peer_send）--------

/**
 * 按收件人读取待投递信封（seq 升序）。
 *
 * `ack` 过的消息永久不再待投递；带 `delivery` 的消息只要没 ack 就仍可投递 ——
 * 传入本次 attempt 时会排除**同一 attempt 已注入过**的消息（避免同轮重复投递），
 * 但保留上一 attempt 投递过却没确认的消息（失败 / 重试时重投）。
 */
export async function readPendingPeerMessages(
  baseDir: string,
  toId: string,
  attempt?: number,
): Promise<PeerEnvelope[]> {
  const envelopes = await readPeerMailbox(baseDir, toId);
  return envelopes
    .filter(
      (env) =>
        !env.ack && (typeof attempt !== "number" || env.delivery?.attempt !== attempt),
    )
    .sort((a, b) => a.seq - b.seq);
}

/**
 * 把本轮实际注入任务书的 messageId 标记为「已投递」（attempt 号 + 时间）。
 * 同一 attempt 重复调用是 no-op；不同 attempt 会覆盖标记，使消息重新可投递。
 * 返回按 seq 序的本次信封（供调用方渲染发件人 / 时间 / 正文）。
 */
export async function markPeerMessagesDelivered(
  baseDir: string,
  toId: string,
  messageIds: readonly string[],
  attempt: number,
): Promise<PeerEnvelope[]> {
  if (messageIds.length === 0) return [];
  const wanted = new Set(messageIds);
  const target = mailboxPath(baseDir, toId);
  return withMailboxChain(target, async () => {
    const envelopes = await readPeerMailbox(baseDir, toId);
    const at = Date.now();
    const marked: PeerEnvelope[] = [];
    let changed = false;
    const next = envelopes.map((env) => {
      if (!wanted.has(env.messageId) || env.ack) return env;
      if (env.delivery?.attempt === attempt) {
        marked.push(env);
        return env;
      }
      changed = true;
      const updated: PeerEnvelope = { ...env, delivery: { attempt, at } };
      marked.push(updated);
      return updated;
    });
    if (changed) {
      await writeMailboxFile(
        target,
        JSON.stringify({ version: MAILBOX_VERSION, envelopes: next } satisfies PeerMailboxFile),
      );
    }
    return marked.sort((a, b) => a.seq - b.seq);
  });
}

/**
 * 会话正常完成时确认消息（幂等）。只确认**本 attempt 已投递**且尚未 ack 的
 * 消息；未投递 / 别的 attempt 的 id 一律不动。返回本次新 ack 的条数。
 */
export async function ackPeerMessages(
  baseDir: string,
  toId: string,
  messageIds: readonly string[],
  attempt: number,
): Promise<number> {
  if (messageIds.length === 0) return 0;
  const wanted = new Set(messageIds);
  const target = mailboxPath(baseDir, toId);
  return withMailboxChain(target, async () => {
    const envelopes = await readPeerMailbox(baseDir, toId);
    const at = Date.now();
    let acked = 0;
    let changed = false;
    const next = envelopes.map((env) => {
      if (!wanted.has(env.messageId) || env.ack || env.delivery?.attempt !== attempt) return env;
      changed = true;
      acked += 1;
      return { ...env, ack: { attempt, at } };
    });
    if (changed) {
      await writeMailboxFile(
        target,
        JSON.stringify({ version: MAILBOX_VERSION, envelopes: next } satisfies PeerMailboxFile),
      );
    }
    return acked;
  });
}

// --- loopback MCP server -----------------------------------------------------

/** 已知子会话的最小投影（服务端只关心身份 / 归属 / 终态）。 */
export interface PeerMailboxSessionRef {
  id: string;
  runId?: string;
  mainSessionId?: string;
  /** 子会话状态（与 shared 的 SuperStatus 同源，复用 isTerminalSuperStatus 判定终态）。 */
  status: SuperStatus;
}

export interface PeerMailboxServerOptions {
  /** 扩展存储根目录（信箱写在 super-sessions/peer-mailbox 下）。 */
  baseDir: string;
  /** 已知子会话（实时读，含 runId / 归属 / 状态）。 */
  getSessions: () => readonly PeerMailboxSessionRef[];
  /** 主会话 id（信箱永不投递给主会话）。 */
  getMainSessionId: () => string | null;
  /** 固定 token（测试）。缺省随机。 */
  token?: string;
  /** 固定端口（测试）。缺省 0 —— OS 分配。 */
  port?: number;
  /** 宿主已销毁时拒绝服务并便于释放。 */
  isDisposed?: () => boolean;
  /**
   * B 案实时投递钩子：peer_send 落信箱后由宿主尝试送到活客户端。
   * 必须 fire-and-forget —— 抛错 / 超时 / 不支持都不能让工具报错，消息仍在
   * 信箱里交给 A 案的启动 / 重试注入兜底。
   */
  onEnqueued?: (envelope: PeerEnvelope) => void | Promise<void>;
}

export interface PeerMailboxServer {
  readonly url: string;
  readonly token: string;
  /** 幂等；释放监听端口。 */
  readonly stop: () => Promise<void>;
  /** 为一个子会话注册发件身份，返回该子会话专用的 token。 */
  readonly registerSender: (fromId: string) => string;
  /** 子会话销毁时撤销其 token。 */
  readonly unregisterSender: (token: string) => void;
}

/** 构造 `session/new.mcpServers` 条目；token 缺省用 server 的共享 token。 */
export function toPeerMailboxConfig(
  server: Pick<PeerMailboxServer, "url" | "token">,
  token: string = server.token,
): McpServerRemote {
  return {
    name: PEER_SEND_MCP_SERVER_NAME,
    type: "streamable-http",
    url: server.url,
    headers: { [PEER_SEND_MCP_TOKEN_HEADER]: token },
  };
}

// 工具声明（面向模型，刻意不本地化）。
const PEER_SEND_TOOL = {
  name: PEER_SEND_TOOL_NAME,
  description:
    "Send a fact or a question to a sibling child session in the SAME run group (same runId). " +
    "For toId, use the exact id: value from the peer roster ('Other tasks in this run') in your task " +
    "prompt (its stable child-session id); the recipient must be that sibling in the same runId. " +
    "Use only to share verified findings or ask a concrete question that helps a sibling's work. " +
    "You MUST NOT use this to dispatch tasks, delegate work, or spawn child sessions — it never starts " +
    "or assigns work. You MUST NOT send secrets, API keys or credentials; content is redacted on disk. " +
    "You cannot send to yourself, to the main session, or to a session in a different run group. " +
    "Sending is non-blocking: this only queues the message and returns its id and sequence number. " +
    "The recipient may receive it at startup / on a retry, or at the next safe boundary while it is " +
    "working (after its tool calls finish and their results are paired, before the next model request). " +
    "If the recipient is unreachable the message stays in its mailbox for a later attempt; a recipient " +
    "that has already completed and been merged cannot be woken.",
  inputSchema: {
    type: "object",
    properties: {
      toId: {
        type: "string",
        description:
          "Recipient id: the exact 'id:' value from the peer roster in your task prompt " +
          "(a stable child-session id, a sibling in the same runId).",
      },
      body: {
        type: "string",
        description:
          "Fact or question to share, ≤2000 characters. Never include secrets or credentials.",
      },
      messageId: {
        type: "string",
        description:
          "Optional idempotency key. Re-sending the same messageId is a no-op (at most one envelope is stored).",
      },
    },
    required: ["toId", "body"],
  },
} as const;

class RpcError extends Error {
  constructor(
    readonly code: number,
    message: string,
  ) {
    super(message);
  }
}

interface RpcResponse {
  jsonrpc: "2.0";
  id: number | string | null;
  result?: unknown;
  error?: { code: number; message: string };
}

function errorResponse(id: number | string | null, code: number, message: string): RpcResponse {
  return { jsonrpc: "2.0", id, error: { code, message } };
}

/** MCP 工具的结构化成功/失败结果（失败时 isError=true，绝不抛到 HTTP 层）。 */
function toolResult(text: string, isError = false): Record<string, unknown> {
  return { content: [{ type: "text", text }], ...(isError ? { isError: true } : {}) };
}

function fail(text: string): Record<string, unknown> {
  return toolResult(text, true);
}

function objectParams(params: unknown): Record<string, unknown> {
  return params && typeof params === "object" && !Array.isArray(params) ? (params as Record<string, unknown>) : {};
}

interface SenderContext {
  token: string;
  fromId: string;
}

function resolveSender(tokenHeader: unknown, senders: Map<string, string>): SenderContext | null {
  if (typeof tokenHeader !== "string" || tokenHeader === "") return null;
  const fromId = senders.get(tokenHeader);
  return fromId ? { token: tokenHeader, fromId } : null;
}

/**
 * 执行 peer_send：校验收件人、限额，落盘并返回结构化结果。
 * 收件人校验失败一律返回 isError 结果，不抛异常、不崩溃 server。
 */
async function callPeerSend(
  rawArgs: unknown,
  sender: SenderContext,
  options: PeerMailboxServerOptions,
): Promise<Record<string, unknown>> {
  const args = objectParams(rawArgs);
  const toId = typeof args.toId === "string" ? args.toId.trim() : "";
  const body = typeof args.body === "string" ? args.body : "";
  if (!toId) return fail("peer_send: toId must be a non-empty string");
  if (!body.trim()) return fail("peer_send: body must be a non-empty string");
  if (body.length > MAX_PEER_BODY_CHARS) {
    return fail(
      `peer_send: body exceeds ${MAX_PEER_BODY_CHARS} characters (got ${body.length}); split into smaller messages`,
    );
  }

  const sessions = options.getSessions();
  // 主会话身份是显式已知的：即便它不在子会话列表里，也要给出明确原因，
  // 不能被「unknown recipient」掩盖（见单测：主会话收件人被拒）。
  if (toId === options.getMainSessionId()) return fail("peer_send: cannot send to the main session");
  const recipient = sessions.find((s) => s.id === toId);
  if (!recipient) return fail(`peer_send: unknown recipient ${toId} (not a known child session in this run)`);
  if (isTerminalSuperStatus(recipient.status)) {
    return fail(`peer_send: recipient ${toId} is already in terminal state (${recipient.status})`);
  }
  if (toId === sender.fromId) return fail("peer_send: cannot send to yourself");

  const from = sessions.find((s) => s.id === sender.fromId);
  if (!from) return fail(`peer_send: sender ${sender.fromId} is no longer a known child session`);
  if (!from.runId || !recipient.runId || from.runId !== recipient.runId) {
    return fail(
      `peer_send: recipient ${toId} is not in the same runId as sender ${sender.fromId} ` +
        `(sender=${from.runId ?? "none"}, recipient=${recipient.runId ?? "none"})`,
    );
  }

  const messageId =
    typeof args.messageId === "string" && args.messageId.trim() !== "" ? args.messageId.trim() : randomUUID();
  const appended = await appendPeerMessage(options.baseDir, {
    messageId,
    fromId: sender.fromId,
    toId,
    body,
    ts: Date.now(),
  });
  if (!appended.ok) return fail(`peer_send: ${appended.reason}`);

  const { envelope, deduplicated } = appended;
  // B 案实时投递：信箱已落盘，通知宿主尝试送到活客户端。同步 / 异步失败都
  // 吞掉 —— 消息仍在信箱里，A 案的启动 / 重试注入会兜底，绝不因投递失败丢消息。
  if (options.onEnqueued) {
    try {
      void Promise.resolve(options.onEnqueued(envelope)).catch(() => undefined);
    } catch {
      // peer_send 的成功语义只取决于落信箱，钩子失败不改变它。
    }
  }
  return toolResult(
    JSON.stringify({
      ok: true,
      messageId: envelope.messageId,
      toId: envelope.toId,
      seq: envelope.seq,
      deduplicated,
    }),
  );
}

async function handleMessage(
  message: unknown,
  sender: SenderContext | null,
  options: PeerMailboxServerOptions,
): Promise<RpcResponse | null> {
  if (!message || typeof message !== "object" || (message as { jsonrpc?: unknown }).jsonrpc !== "2.0") {
    return errorResponse(null, JsonRpcErrorCode.InvalidRequest, "Invalid JSON-RPC request");
  }
  const msg = message as { id?: number | string | null; method?: unknown; params?: unknown };
  const hasId = Object.prototype.hasOwnProperty.call(msg, "id");
  const method = msg.method;
  if (typeof method !== "string") {
    return hasId ? errorResponse(msg.id ?? null, JsonRpcErrorCode.InvalidRequest, "Missing method") : null;
  }
  if (!hasId) return null; // notification
  const id = msg.id ?? null;
  try {
    let result: unknown;
    switch (method) {
      case "initialize": {
        const params = objectParams(msg.params);
        const requested = typeof params.protocolVersion === "string" ? params.protocolVersion : "";
        const protocolVersion = SUPPORTED_PROTOCOL_VERSIONS.has(requested) ? requested : DEFAULT_PROTOCOL_VERSION;
        result = {
          protocolVersion,
          capabilities: { tools: {} },
          serverInfo: { name: PEER_SEND_MCP_SERVER_NAME, version: SERVER_VERSION },
        };
        break;
      }
      case "ping":
        result = {};
        break;
      case "tools/list":
        result = { tools: [PEER_SEND_TOOL] };
        break;
      case "tools/call": {
        const params = objectParams(msg.params);
        if (typeof params.name !== "string") {
          throw new RpcError(JsonRpcErrorCode.InvalidParams, "Missing required parameter: name");
        }
        if (params.name !== PEER_SEND_TOOL_NAME) {
          throw new RpcError(JsonRpcErrorCode.MethodNotFound, `Unknown tool: ${params.name}`);
        }
        if (!sender) return errorResponse(id, JsonRpcErrorCode.InvalidParams, "peer_send: unauthenticated sender");
        result = await callPeerSend(params.arguments, sender, options);
        break;
      }
      default:
        throw new RpcError(JsonRpcErrorCode.MethodNotFound, `Method not found: ${method}`);
    }
    return { jsonrpc: "2.0", id, result };
  } catch (error) {
    if (error instanceof RpcError) return errorResponse(id, error.code, error.message);
    return errorResponse(id, JsonRpcErrorCode.InternalError, errorMessage(error));
  }
}

function readBody(request: IncomingMessage): Promise<string> {
  return new Promise<string>((resolve, reject) => {
    const chunks: Buffer[] = [];
    let size = 0;
    request.on("data", (chunk: Buffer) => {
      size += chunk.length;
      if (size > MAX_REQUEST_BODY_BYTES) {
        reject(new Error("Request body exceeds 8MB limit"));
        request.destroy();
        return;
      }
      chunks.push(chunk);
    });
    request.on("end", () => resolve(Buffer.concat(chunks).toString("utf8")));
    request.on("error", reject);
  });
}

/** 启动 loopback MCP server；stop 幂等并释放端口。 */
export async function startPeerMailboxMcpServer(options: PeerMailboxServerOptions): Promise<PeerMailboxServer> {
  const token = options.token ?? randomUUID();
  // token → fromId：每个子会话一个专用 token（宿主 registerSender 注入）。
  const senders = new Map<string, string>();
  let stopped = false;
  const sockets = new Set<Socket>();
  let server: Server | null = null;

  const handleHttp = async (request: IncomingMessage, response: ServerResponse): Promise<void> => {
    if (request.method !== "POST") {
      response.writeHead(405, { allow: "POST" });
      response.end();
      return;
    }
    // 绝不记录 token / headers。
    const tokenHeader = request.headers[PEER_SEND_MCP_TOKEN_HEADER];
    // 一个 header 两种取值：共享 token（childMcpServers 里的占位配置，无发件身份）
    // 或 registerSender 注册的子会话专用 token（可反查 fromId）。二者都不是 → 401。
    const isSharedToken = tokenHeader === token;
    const sender = resolveSender(tokenHeader, senders);
    if (!isSharedToken && !sender) {
      response.writeHead(401, { "content-type": "text/plain" });
      response.end("unauthorized");
      return;
    }
    if (options.isDisposed?.()) {
      response.writeHead(503, { "content-type": "text/plain" });
      response.end("host disposed");
      return;
    }
    const body = await readBody(request);
    let parsed: unknown;
    try {
      parsed = JSON.parse(body);
    } catch {
      response.writeHead(400, { "content-type": "application/json" });
      response.end(JSON.stringify(errorResponse(null, JsonRpcErrorCode.ParseError, "Parse error: invalid JSON")));
      return;
    }
    const batch = Array.isArray(parsed);
    if (batch && (parsed as unknown[]).length === 0) {
      response.writeHead(400, { "content-type": "application/json" });
      response.end(JSON.stringify(errorResponse(null, JsonRpcErrorCode.InvalidRequest, "Empty batch is not allowed")));
      return;
    }
    const messages: unknown[] = batch ? (parsed as unknown[]) : [parsed];
    const replies: RpcResponse[] = [];
    for (const message of messages) {
      const reply = await handleMessage(message, sender, options);
      if (reply) replies.push(reply);
    }
    if (replies.length === 0) {
      response.writeHead(202);
      response.end();
      return;
    }
    response.writeHead(200, { "content-type": "application/json" });
    response.end(JSON.stringify(batch ? replies : replies[0]));
  };

  server = createServer((request, response) => {
    void handleHttp(request, response).catch((error: unknown) => {
      if (!response.headersSent) response.writeHead(500, { "content-type": "application/json" });
      response.end(
        JSON.stringify(errorResponse(null, JsonRpcErrorCode.InternalError, `MCP server: ${errorMessage(error)}`)),
      );
    });
  });
  server.on("connection", (socket: Socket) => {
    sockets.add(socket);
    socket.on("close", () => sockets.delete(socket));
  });

  await new Promise<void>((resolve, reject) => {
    const current = server as Server;
    current.once("error", reject);
    current.listen(options.port ?? 0, "127.0.0.1", () => {
      current.off("error", reject);
      resolve();
    });
  });

  const active = server as Server;
  const address = active.address();
  const port = typeof address === "object" && address ? address.port : 0;
  const url = `http://127.0.0.1:${port}/mcp`;

  const stop = (): Promise<void> =>
    new Promise<void>((resolve, reject) => {
      if (stopped) {
        resolve();
        return;
      }
      stopped = true;
      senders.clear();
      const current = active;
      current.close((error) => (error ? reject(error) : resolve()));
      for (const socket of sockets) socket.destroy();
      sockets.clear();
    });

  return {
    url,
    token,
    stop,
    registerSender: (fromId: string) => {
      const senderToken = randomUUID();
      senders.set(senderToken, fromId);
      return senderToken;
    },
    unregisterSender: (senderToken: string) => {
      senders.delete(senderToken);
    },
  };
}

/** 测试辅助：确认某路径是否存在（生产代码不用）。 */
export function peerMailboxFileExists(baseDir: string, toId: string): boolean {
  return existsSync(mailboxPath(baseDir, toId));
}
