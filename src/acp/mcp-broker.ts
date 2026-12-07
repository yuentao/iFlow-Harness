/**
 * Host-side MCP broker: ONE process per configured MCP server, shared by every
 * Super Agent child session.
 *
 * Why this exists (2026-11-18): each child session runs its own CLI process
 * (that is the isolation model — own worktree, own ACP session). The CLI
 * spawns one process chain per configured MCP server for every session it
 * creates, so N concurrent children used to mean N copies of every MCP server
 * (and, before this module, the children had MCP switched off entirely because
 * of that cost). The host now owns the servers:
 *
 *   child CLI ──HTTP (streamable)──▶ host broker ──stdio/http/sse──▶ real server
 *
 * The broker speaks the MCP protocol on both sides. Downstream it is a
 * stateless streamable-HTTP MCP server (the CLI's `type: "http"` transport
 * accepts plain `application/json` responses — probed in the vendored bundle:
 * `StreamableHTTPClientTransport.send()` parses `application/json` and
 * `text/event-stream`, and its `start()` only allocates an AbortController, so
 * no SSE GET is required; a 405 on GET is explicitly tolerated). Upstream it
 * is an MCP client for the transports the CLI itself supports:
 *
 *  - `stdio`  — `command` + `args` + `env` (spawned once, NDJSON JSON-RPC)
 *  - `http` / `streamable-http` — `url` / `httpUrl`, JSON or SSE response body
 *  - `sse` — legacy HTTP+SSE (`event: endpoint` then POST to it)
 *
 * Wire behavior verified against `vendor/iflow-fork/bundle/iflow.js`:
 *  - `session/new` accepts `mcpServers[]` entries shaped
 *    `{name?, command?, args?, env?, cwd?, url?, httpUrl?, headers?,
 *    type?: "stdio"|"sse"|"http"|"streamable-http", ...}` (zod schema at the
 *    ACP request layer). `headers` is a `Record<string,string>`, `env` is an
 *    array of `{name,value}`
 *  - `newSessionConfig()` starts from the CLI's own configured servers
 *    (`{...settings.merged.mcpServers}`) and assigns each REQUEST server into
 *    that map by name (`l[name || "unnamed"] = ...`), i.e. a request entry
 *    OVERRIDES a configured server of the same name. That is what lets a child
 *    receive `{name: "demo", type: "http", url: <broker>}` while the user's
 *    on-disk config still says `{command: "npx", ...}`
 *  - `--allowed-mcp-server-names` filters the MERGED map (settings + request)
 *    down to the named servers, so the child can be scoped to exactly the
 *    broker names — no configured stdio server is ever spawned by the child.
 *
 * Deliberate limits (do not paper over):
 *  - This is a stateless gateway: `initialize` is answered from the shared
 *    upstream handshake, and per-child MCP sessions share one upstream
 *    connection. Server→client requests (sampling / elicitation) are now
 *    RECEIVED and answered generically: `ping` → `{}`, everything else →
 *    JSON-RPC -32601 "Method not found". They are NOT routed to a specific
 *    child CLI: the vendored bundle registers no
 *    `setRequestHandler("sampling/createMessage")` handler, so end-to-end
 *    sampling/elicitation needs a fork-side change and is a SEPARATE case —
 *    the offline fake server only proves receive + reply, not real routing.
 *  - Upstream `websocket` URLs ARE supported via one shared WebSocket client
 *    (same "one process chain per server" rule as the other transports). The
 *    ws constructor is injected (`WebSocketImpl`) so offline tests can drive
 *    a local fake server without any external network.
 *  - Outbound HTTP uses `node:http(s)` directly, not global `fetch`: the
 *    extension host patches `fetch` with a proxy agent that throws on SOCKS /
 *    scheme-less system proxies (same reason `models-query.ts` does this).
 */
import { execFile, spawn, type ChildProcess } from "node:child_process";
import { randomUUID } from "node:crypto";
import { existsSync } from "node:fs";
import { createServer, request as httpRequest, type IncomingMessage, type Server, type ServerResponse } from "node:http";
import { request as httpsRequest } from "node:https";
import path from "node:path";
import WebSocket from "ws";
import type { McpServer, McpToolView } from "./protocol.js";

/** Header the child's CLI must present — keeps other local processes out. */
export const MCP_BROKER_TOKEN_HEADER = "x-iflow-mcp-broker";

/** Cap on a downstream request body (mirrors the NDJSON frame limit). */
const MAX_REQUEST_BODY_BYTES = 8 * 1024 * 1024;
/** Cap on collected upstream HTTP response bodies. */
const MAX_UPSTREAM_BODY_BYTES = 8 * 1024 * 1024;
/** Cap on one buffered NDJSON/SSE line while waiting for its terminating
 * newline. Mirrors `NdjsonParser.MAX_BUFFER_BYTES` in `jsonrpc.ts`: MCP frames
 * are small JSON-RPC envelopes, so a line that grows past 8MB is runaway
 * output and must be dropped instead of growing without bound. */
const MAX_NDJSON_FRAME_BYTES = 8 * 1024 * 1024;
/** Grace period before `server.close()` forcibly closes lingering sockets. */
const SERVER_CLOSE_TIMEOUT_MS = 5_000;
/** Tail of an MCP server's stderr kept for error messages. */
const STDERR_TAIL_CHARS = 4_000;
/** Cap on stderr text embedded in a single `[mcp-broker]` log line (~2KB). */
const LOG_STDERR_CHARS = 2_000;
/** Default per-request timeout. Tool calls may legitimately run for minutes. */
const DEFAULT_REQUEST_TIMEOUT_MS = 300_000;
/**
 * Bounded timeout for the splash/activation warm-up of ONE upstream server.
 * `requestTimeoutMs` (300s) is right for tool calls but far too long for
 * activation: a hung `npx` would otherwise keep the whole broker "not ready"
 * for five minutes. A failed/slow server is reported but never blocks its peers.
 *
 * Raised from 8s to 30s: real servers (npx cold start, HTTP tools/list) can take
 * more than 8s on a loaded machine; cutting them off early made child sessions
 * dispatch without tools. Still injectable via `prewarmTimeoutMs` for tests.
 */
export const DEFAULT_PREWARM_SERVER_TIMEOUT_MS = 30_000;
/** Retry ladder for a FAILED stdio warm-up (2 retries: 1s then 3s). A timeout
 * is never retried — a hung server still fails within the per-server bound. */
const DEFAULT_PREWARM_RETRY_DELAYS_MS: readonly number[] = [1_000, 3_000];
/** Delay before the background reconnect after an upstream death. */
const DEFAULT_RECONNECT_DELAY_MS = 1_000;

const INITIALIZE_PARAMS = {
  protocolVersion: "2024-11-05",
  capabilities: {},
  clientInfo: { name: "iflow-harness-mcp-broker", version: "1.0.0" },
};

export interface McpBrokerServerConfig {
  name: string;
  type: "stdio" | "http" | "sse" | "websocket";
  command?: string;
  args: string[];
  env: Record<string, string>;
  cwd?: string;
  url?: string;
  headers: Record<string, string>;
}

/** An upstream server→client JSON-RPC request (sampling / elicitation / ping). */
export interface McpUpstreamRequest {
  method: string;
  params?: unknown;
  id: number | string;
}

/** What the host wants sent back for an upstream request. `void` = use the
 * broker's generic fallback (ping → `{}`, otherwise -32601 Method not found). */
export type McpUpstreamReply =
  | { result: unknown }
  | { error: { code: number; message: string } }
  | void;

export interface McpBrokerOptions {
  /** Merged MCP server dict (global settings + project settings). */
  servers: Record<string, unknown>;
  /** Default cwd for stdio servers that do not declare one. */
  cwd?: string;
  log?: (level: "info" | "warn" | "error", message: string) => void;
  requestTimeoutMs?: number;
  /** Per-server bound for warm-up (`prewarmAll`/`ready`). Defaults to
   * {@link DEFAULT_PREWARM_SERVER_TIMEOUT_MS}; unrelated to tool-call timeout. */
  prewarmTimeoutMs?: number;
  /** Backoff ladder for failed stdio warm-up attempts. Length = number of
   * retries (default 2: 1s then 3s). Tests inject `[0, 0]` to stay fast. */
  prewarmRetryDelaysMs?: readonly number[];
  host?: string;
  port?: number;
  /** Fired (debounced) when a connection state/tool declaration actually
   * changes, so the panel can push a fresh `mcpStatus` reply without waiting
   * for the webview to open the card and press 刷新. */
  onStatusChange?: () => void;
  /** ws-style constructor used for `websocket` upstreams. Defaults to the
   * statically imported `ws` package (bundled into the host). Tests inject a
   * local fake impl to stay fully offline. */
  webSocketImpl?: unknown;
  /** Delay before a background reconnect after an unexpected upstream death.
   * Defaults to 1000ms; tests may set a large value to observe only the
   * request-triggered reconnect. */
  reconnectDelayMs?: number;
  /** Called for upstream→broker requests (server→client). Return a result or
   * error to decide the reply, or nothing to use the generic fallback. */
  onUpstreamRequest?: (serverName: string, request: McpUpstreamRequest) => McpUpstreamReply;
}

export interface McpBrokerStatus {
  name: string;
  type: string;
  connected: boolean;
  /** True between `ensure()` starting and the upstream handshake settling.
   * The panel maps this to the webview's "connecting" blue dot instead of a
   * false red "connection failed" light. */
  connecting: boolean;
  /** Tool declarations cached from the shared upstream `tools/list`. This is
   * the honest source of the `≈N tokens` chip: the main session disables MCP
   * so the CLI report carries an empty `tools[]`. */
  tools: McpToolView[];
  error?: string;
}

/** Outcome of warming one upstream during `prewarmAll()`/`ready()`. */
export interface McpServerReadyResult {
  name: string;
  /** True when handshake + `tools/list` settled successfully within the bound. */
  ok: boolean;
  tools: McpToolView[];
  error?: string;
}

interface JsonRpcMessage {
  jsonrpc?: string;
  id?: number | string | null;
  method?: string;
  params?: unknown;
  result?: unknown;
  error?: { code?: number; message?: string; data?: unknown };
}

interface UpstreamClient {
  readonly initResult: unknown;
  initialize(): Promise<void>;
  request(method: string, params: unknown): Promise<unknown>;
  notify(method: string, params?: unknown): void;
  /** Send an already-formed JSON-RPC message (used to answer upstream→broker
   * requests — those carry an `id` + `result`/`error`, not a `method`). */
  sendRaw(message: JsonRpcMessage): void;
  /** Register the handler for upstream→broker requests (`method` + `id`).
   * Set by the broker BEFORE `initialize()` so early requests are not lost. */
  onInboundRequest(handler: (message: JsonRpcMessage) => void): void;
  /** Recent stderr text (stdio upstreams only) for immediate failure logs. */
  stderrTail?: () => string;
  /** Transport still usable? The broker re-checks this before reusing a
   * cached client (an exited stdio child or closed socket is a zombie). */
  isAlive(): boolean;
  /** Fired once (set by the broker before `initialize()`) when the transport
   * dies unexpectedly. `reason` already includes exit code/signal + stderr. */
  onDeath?: (reason: string) => void;
  close(): Promise<void>;
}

interface UpstreamState {
  config: McpBrokerServerConfig;
  client: UpstreamClient | null;
  /** Client handed to `initialize()` but not settled yet — dispose() must be
   * able to close it; a failed handshake never reaches `client` above. */
  connectingClient: UpstreamClient | null;
  connecting: Promise<UpstreamClient> | null;
  error: string | null;
  /** Tool declarations from the shared upstream `tools/list`, cached once.
   * Empty until the handshake succeeds and the listing completes. */
  tools: McpToolView[];
  /** Delayed background reconnect after an unexpected upstream death. */
  reconnectTimer: ReturnType<typeof setTimeout> | null;
}

interface HttpRawResponse {
  status: number;
  headers: Record<string, string | string[] | undefined>;
  body: string;
}

function messageOf(error: unknown): string {
  if (error instanceof Error) return error.message;
  return String(error);
}

/** Marker for a request rejected because the transport was ALREADY dead
 * (never sent). A pending request killed mid-flight by `failAll()` is NOT
 * marked — retrying it would silently re-execute an uncertain tool call. */
function deadTransportError(message: string): Error {
  return Object.assign(new Error(message), { iflowDeadTransport: true });
}

function isDeadTransportError(error: unknown): boolean {
  return Boolean(
    error &&
      typeof error === "object" &&
      (error as { iflowDeadTransport?: boolean }).iflowDeadTransport === true,
  );
}

/** One consistent, immediately-emitted failure log line. The stderr tail is
 * capped so a chatty upstream cannot flood the host log. */
function formatBrokerError(name: string, reason: string, stderrTail?: string): string {
  const tail = (stderrTail ?? "").trim();
  const detail = tail ? `${reason}；stderr: ${tail.slice(-LOG_STDERR_CHARS)}` : reason;
  return `[mcp-broker] ${name}: ${detail}`;
}

function asRecord(value: unknown): Record<string, unknown> | null {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;
}

/** `env` is an array of `{name,value}` in the CLI's schema, but hand-written
 * settings often use a plain object — accept both. */
function normalizeEnv(value: unknown): Record<string, string> {
  const out: Record<string, string> = {};
  if (Array.isArray(value)) {
    for (const entry of value) {
      const record = asRecord(entry);
      const name = typeof record?.name === "string" ? record.name : null;
      if (!name) continue;
      out[name] = String(record?.value ?? "");
    }
    return out;
  }
  const record = asRecord(value);
  if (record) {
    for (const [key, raw] of Object.entries(record)) {
      if (typeof raw === "string" || typeof raw === "number" || typeof raw === "boolean") {
        out[key] = String(raw);
      }
    }
  }
  return out;
}

function normalizeHeaders(value: unknown): Record<string, string> {
  return normalizeEnv(value);
}

function asStringArray(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value.filter((entry): entry is string => typeof entry === "string");
}

/**
 * Normalize a raw upstream `tools/list` result into the same shape the CLI's
 * mcp-status Mod reports (`McpToolView`). The schema key differs by producer:
 * the CLI loader picks `parametersJsonSchema ?? parameters`, while a plain
 * MCP server's tools/list carries `inputSchema`. Prefer the loader's key,
 * accept the others as fallbacks — the token estimate then counts the same
 * JSON the model actually sees.
 *
 * Same per-server JSON budget as the CLI loader (`mcp-status-loader.cjs`,
 * `TOOLS_JSON_BUDGET = 4MB`): one server's declaration dump must not blow the
 * ACP client's 8MB NDJSON frame cap. A schema that no longer fits is dropped
 * for that tool only and flagged `schemaOmitted`, so the detail view can say
 * why it is missing instead of silently showing nothing.
 */
const TOOLS_JSON_BUDGET = 4 * 1024 * 1024;

function toolViewsFromListing(result: unknown): McpToolView[] {
  const record = asRecord(result);
  const rawTools = Array.isArray(record?.tools) ? record.tools : [];
  const views: McpToolView[] = [];
  let budget = TOOLS_JSON_BUDGET;
  for (const raw of rawTools) {
    const tool = asRecord(raw);
    if (!tool || typeof tool.name !== "string") continue;
    const schema = tool.parametersJsonSchema ?? tool.inputSchema ?? tool.parameters;
    const view: McpToolView = {
      name: tool.name,
      ...(typeof tool.description === "string" ? { description: tool.description } : {}),
    };
    if (schema !== undefined && schema !== null) {
      let json: string | undefined;
      try {
        json = JSON.stringify(schema);
      } catch {
        json = undefined;
      }
      if (json !== undefined && json.length <= budget) {
        view.schema = schema;
        budget -= json.length;
      } else {
        view.schemaOmitted = true;
      }
    }
    views.push(view);
  }
  return views;
}

/**
 * Turn the on-disk `mcpServers` dict into broker configs.
 *
 * Skips (and reports) entries the broker cannot serve honestly: `disabled`
 * servers and entries with no usable command/url. `websocket` entries are now
 * served by a shared WebSocket client like any other transport. The caller
 * uses the returned names as the child's `--allowed-mcp-server-names` list, so
 * a skipped server is ALSO absent from the child — never silently left to be
 * spawned per child.
 */
export function normalizeBrokerServers(input: Record<string, unknown> | null | undefined): {
  servers: McpBrokerServerConfig[];
  skipped: { name: string; reason: string }[];
} {
  const servers: McpBrokerServerConfig[] = [];
  const skipped: { name: string; reason: string }[] = [];
  for (const [name, raw] of Object.entries(input ?? {})) {
    const record = asRecord(raw);
    if (!record) {
      skipped.push({ name, reason: "配置不是对象" });
      continue;
    }
    if (record.disabled === true) {
      skipped.push({ name, reason: "已禁用" });
      continue;
    }
    const declared = typeof record.type === "string" ? record.type : null;
    const command = typeof record.command === "string" ? record.command : undefined;
    const url = typeof record.url === "string" ? record.url : undefined;
    const httpUrl = typeof record.httpUrl === "string" ? record.httpUrl : undefined;
    const isWsUrl = (value: string | undefined): boolean => Boolean(value && /^wss?:/i.test(value));
    // A ws/wss target is a websocket transport even if a hand-written config
    // still says `type: "sse"` — driving it over node:http would only produce
    // a confusing protocol error. A real `command` (stdio) still wins.
    const websocket = declared === "websocket" || isWsUrl(httpUrl) || isWsUrl(url);
    const type: McpBrokerServerConfig["type"] | null =
      websocket && declared !== "stdio" && !command
        ? "websocket"
        : declared === "http" || declared === "streamable-http"
          ? "http"
          : declared === "sse"
            ? "sse"
            : declared === "stdio"
              ? "stdio"
              : command
                ? "stdio"
                : httpUrl
                  ? "http"
                  : url
                    ? "sse"
                    : null;
    if (!type) {
      skipped.push({ name, reason: "缺少 command 或 url" });
      continue;
    }
    if (type === "stdio" && !command) {
      skipped.push({ name, reason: "stdio 服务器缺少 command" });
      continue;
    }
    if (type !== "stdio" && !url && !httpUrl) {
      skipped.push({ name, reason: "远程服务器缺少 url" });
      continue;
    }
    const target = httpUrl ?? url ?? "";
    servers.push({
      name,
      type,
      command,
      args: asStringArray(record.args),
      env: normalizeEnv(record.env),
      cwd: typeof record.cwd === "string" ? record.cwd : undefined,
      url: type === "stdio" ? undefined : target,
      headers: normalizeHeaders(record.headers),
    });
  }
  return { servers, skipped };
}

/**
 * Injectable environment for the Windows command lookup. Tests supply a
 * virtual `exists` (or a temp dir) so the resolution logic runs unchanged on
 * macOS/ubuntu CI, where `process.platform !== "win32"`.
 */
export interface WindowsLookupEnv {
  /** Raw PATHEXT value, e.g. ".COM;.EXE;.BAT;.CMD". */
  pathExt: string;
  /** Raw PATH value. */
  pathValue: string;
  /** PATH separator (usually ";" on Windows). */
  delimiter: string;
  /** Existence check for one candidate path. */
  exists: (candidate: string) => boolean;
}

/** Result of one Windows command lookup. */
export interface WindowsCommandLookup {
  /** First existing candidate, or null when none was found. */
  resolved: string | null;
  /** Every path checked, in order — surfaced in actionable errors. */
  candidates: string[];
}

/**
 * Resolve a Windows stdio command the way `CreateProcess` does, but SAFER:
 * an extensionless file (e.g. the Unix `npx` shim installed by nvmd) is
 * NEVER accepted, because `spawn(..., {shell:false})` cannot execute it and
 * surfaces only an opaque ENOENT. Only paths whose name already carries an
 * extension are tried verbatim; a bare command is tried with each PATHEXT
 * variant in every PATH directory.
 */
export function lookupWindowsCommand(command: string, env: WindowsLookupEnv): WindowsCommandLookup {
  const exts = (env.pathExt || ".COM;.EXE;.BAT;.CMD")
    .split(";")
    .map((ext) => ext.trim().toLowerCase())
    .filter(Boolean)
    .map((ext) => (ext.startsWith(".") ? ext : `.${ext}`));
  const extensions = exts.length > 0 ? exts : [".com", ".exe", ".bat", ".cmd"];
  // A command that already carries an extension is honored as-is (original
  // behavior). A bare `npx` must NOT match the extensionless shim that sits
  // next to `npx.cmd` in the same directory — that was the ENOENT bug.
  const names = path.extname(command) ? [command] : extensions.map((ext) => `${command}${ext}`);
  const hasSeparator = command.includes("/") || command.includes("\\");
  const dirs = hasSeparator ? [""] : env.pathValue.split(env.delimiter).filter(Boolean);
  const candidates: string[] = [];
  for (const dir of dirs) {
    for (const name of names) {
      const candidate = dir ? path.join(dir, name) : name;
      candidates.push(candidate);
      if (env.exists(candidate)) return { resolved: candidate, candidates };
    }
  }
  return { resolved: null, candidates };
}

/** Injectable seams for {@link buildStdioSpawnSpec}; production uses real env. */
export interface StdioSpawnSpecOptions {
  platform: NodeJS.Platform;
  /** COMSPEC value used to wrap `.cmd`/`.bat` (defaults to `cmd.exe`). */
  comspec?: string;
  lookup: (command: string) => WindowsCommandLookup;
}

/** Pure form of {@link buildStdioSpawn}, testable on any platform. */
export function buildStdioSpawnSpec(
  command: string,
  args: string[],
  options: StdioSpawnSpecOptions,
): { command: string; args: string[] } {
  if (options.platform !== "win32") return { command, args };
  const { resolved, candidates } = options.lookup(command);
  if (!resolved) {
    const tried = candidates.length > 0 ? candidates.join("、") : "（PATH 为空，没有候选路径）";
    const advice = path.extname(command)
      ? `请检查该路径是否存在，或修正 PATH`
      : `请把 command 改为 "${command}.cmd"（或 .exe/.bat），或修正 PATH/PATHEXT`;
    throw new Error(
      `Windows 上找不到可执行文件 "${command}"：已尝试 ${tried}；${advice}。`,
    );
  }
  if (!/\.(cmd|bat)$/i.test(resolved)) return { command: resolved, args };
  const comspec = options.comspec || "cmd.exe";
  const line = [resolved, ...args].map(quoteWindowsArg).join(" ");
  return { command: comspec, args: ["/d", "/s", "/c", line] };
}

/**
 * Resolve a stdio command the way `cross-spawn` does (the CLI's own MCP
 * transport uses it): on Windows a bare `npx` must become `npx.cmd` and a
 * `.cmd`/`.bat` must be launched through `cmd.exe /d /s /c`. `spawn` with
 * `shell: false` alone fails with ENOENT for every npm-installed server.
 */
export function buildStdioSpawn(command: string, args: string[]): { command: string; args: string[] } {
  return buildStdioSpawnSpec(command, args, {
    platform: process.platform,
    comspec: process.env.ComSpec || "cmd.exe",
    lookup: (cmd) =>
      lookupWindowsCommand(cmd, {
        pathExt: process.env.PATHEXT ?? ".COM;.EXE;.BAT;.CMD",
        pathValue: process.env.PATH ?? "",
        delimiter: path.delimiter,
        exists: existsSync,
      }),
  });
}

function quoteWindowsArg(value: string): string {
  return /[\s"]/u.test(value) ? `"${value.replace(/"/g, '""')}"` : value;
}

function killTree(child: ChildProcess): Promise<void> {
  if (child.pid === undefined) return Promise.resolve();
  if (process.platform === "win32") {
    return new Promise<void>((resolve) => {
      execFile("taskkill", ["/pid", String(child.pid), "/T", "/F"], { windowsHide: true }, () => resolve());
    });
  }
  try {
    child.kill();
  } catch {
    // Already gone.
  }
  return Promise.resolve();
}

/** Split a buffer of SSE text into complete events (`\n\n` separated). */
function drainSseEvents(buffer: string): { events: { event: string; data: string }[]; rest: string } {
  const normalized = buffer.replace(/\r\n/g, "\n");
  const chunks = normalized.split("\n\n");
  const rest = chunks.pop() ?? "";
  const events: { event: string; data: string }[] = [];
  for (const chunk of chunks) {
    let event = "message";
    const data: string[] = [];
    for (const line of chunk.split("\n")) {
      if (line.startsWith(":")) continue;
      const colon = line.indexOf(":");
      if (colon < 0) continue;
      const field = line.slice(0, colon);
      const value = line.slice(colon + 1).replace(/^ /, "");
      if (field === "event") event = value;
      else if (field === "data") data.push(value);
    }
    if (data.length > 0) events.push({ event, data: data.join("\n") });
  }
  return { events, rest };
}

function readJsonRpcResponse(message: JsonRpcMessage, id: number | string): unknown {
  if (message.error) {
    const code = typeof message.error.code === "number" ? message.error.code : -32000;
    throw new Error(`MCP error ${code}: ${message.error.message ?? "unknown error"}`);
  }
  return message.result;
}

function parseJsonRpcBody(body: string, id: number | string): unknown {
  const parsed = JSON.parse(body) as unknown;
  const messages = Array.isArray(parsed) ? parsed : [parsed];
  for (const raw of messages) {
    const message = asRecord(raw) as JsonRpcMessage | null;
    if (!message) continue;
    if (message.id === id) return readJsonRpcResponse(message, id);
  }
  throw new Error("MCP server returned no response for the request");
}

// ---------------------------------------------------------------------------
// Upstream: stdio
// ---------------------------------------------------------------------------

class StdioUpstreamClient implements UpstreamClient {
  initResult: unknown = null;
  onDeath?: (reason: string) => void;
  private child: ChildProcess | null = null;
  private dead = false;
  private buffer = "";
  private stderrText = "";
  private nextId = 1;
  private inboundHandler: ((message: JsonRpcMessage) => void) | null = null;
  private readonly pending = new Map<
    number,
    { resolve: (value: unknown) => void; reject: (error: Error) => void; timer: NodeJS.Timeout }
  >();

  constructor(
    private readonly config: McpBrokerServerConfig,
    private readonly timeoutMs: number,
    private readonly defaultCwd: string | undefined,
    private readonly log?: (level: "info" | "warn" | "error", message: string) => void,
  ) {}

  async initialize(): Promise<void> {
    this.start();
    try {
      const result = await this.request("initialize", INITIALIZE_PARAMS);
      this.initResult = result;
      this.notify("notifications/initialized");
    } catch (error) {
      this.logFailure(`握手失败：${messageOf(error)}`);
      throw error;
    }
  }

  stderrTail(): string {
    return this.stderrText;
  }

  /** A cached client is only reusable while its child is genuinely running. */
  isAlive(): boolean {
    const child = this.child;
    // `exitCode`/`signalCode` are set by Node on exit (undefined in fakes);
    // `dead` is set synchronously by our exit/error handlers.
    return (
      Boolean(child) &&
      !this.dead &&
      !child?.killed &&
      typeof child?.exitCode !== "number" &&
      child?.signalCode == null
    );
  }

  /** Record a dead transport once, notify the broker, and fail in-flight work. */
  private markDead(reason: string): void {
    if (this.dead) return;
    this.dead = true;
    this.onDeath?.(reason);
  }

  /** Emit one actionable line at the failure site — never only on exit. */
  private logFailure(reason: string, level: "warn" | "error" = "error"): void {
    this.log?.(level, formatBrokerError(this.config.name, reason, this.stderrText));
  }

  request(method: string, params: unknown): Promise<unknown> {
    const id = this.nextId++;
    return new Promise<unknown>((resolve, reject) => {
      if (!this.child?.stdin?.writable) {
        reject(deadTransportError(`MCP server "${this.config.name}" 进程未运行`));
        return;
      }
      const timer = setTimeout(() => {
        this.pending.delete(id);
        reject(
          new Error(
            `MCP server "${this.config.name}" 在 ${this.timeoutMs}ms 内没有响应 ${method}`,
          ),
        );
      }, this.timeoutMs);
      timer.unref?.();
      this.pending.set(id, { resolve, reject, timer });
      this.write({ jsonrpc: "2.0", id, method, params });
    });
  }

  notify(method: string, params?: unknown): void {
    this.write(params === undefined ? { jsonrpc: "2.0", method } : { jsonrpc: "2.0", method, params });
  }

  sendRaw(message: JsonRpcMessage): void {
    this.write(message);
  }

  onInboundRequest(handler: (message: JsonRpcMessage) => void): void {
    this.inboundHandler = handler;
  }

  async close(): Promise<void> {
    const child = this.child;
    this.child = null;
    // Intentional shutdown is not an upstream death: mark dead for liveness
    // but do NOT fire onDeath (no error, no reconnect).
    this.dead = true;
    this.failAll(new Error(`MCP server "${this.config.name}" 已关闭`));
    if (child) await killTree(child);
  }

  private start(): void {
    const command = this.config.command;
    if (!command) throw new Error(`MCP server "${this.config.name}" 缺少 command`);
    let spawnSpec: { command: string; args: string[] };
    try {
      spawnSpec = buildStdioSpawn(command, this.config.args);
    } catch (error) {
      const detail = messageOf(error);
      this.logFailure(`无法启动（command="${command}"）：${detail}`);
      throw new Error(`MCP server "${this.config.name}" 无法启动：${detail}`);
    }
    let child: ChildProcess;
    try {
      child = spawn(spawnSpec.command, spawnSpec.args, {
        cwd: this.config.cwd ?? this.defaultCwd,
        env: { ...process.env, ...this.config.env },
        stdio: ["pipe", "pipe", "pipe"],
        windowsHide: true,
      });
    } catch (error) {
      const detail = messageOf(error);
      this.logFailure(`spawn 失败（command="${command}"，resolved="${spawnSpec.command}"）：${detail}`);
      throw new Error(`MCP server "${this.config.name}" spawn 失败：${detail}`);
    }
    this.child = child;
    child.stdout?.setEncoding("utf8");
    child.stdout?.on("data", (chunk: string) => this.onData(chunk));
    child.stderr?.setEncoding("utf8");
    child.stderr?.on("data", (chunk: string) => {
      this.stderrText = (this.stderrText + chunk).slice(-STDERR_TAIL_CHARS);
    });
    // A write to a destroyed stdin pipe raises an async 'error' on the stream
    // itself (EPIPE), not on the ChildProcess 'error' event. Without a
    // listener that is an uncaught exception capable of killing the host.
    child.stdin?.on("error", (error: unknown) => {
      const reason = `stdin 错误：${messageOf(error)}`;
      this.logFailure(reason);
      this.markDead(reason);
      this.failAll(error instanceof Error ? error : new Error(reason));
    });
    child.on("error", (error) => {
      const reason = `spawn 失败（command="${command}"，resolved="${spawnSpec.command}"）：${messageOf(error)}`;
      this.logFailure(reason);
      this.markDead(reason);
      this.failAll(error);
    });
    child.on("exit", (code, signal) => {
      const detail = `code=${String(code)} signal=${String(signal)}`;
      if (code !== 0 || signal) {
        this.logFailure(`进程异常退出（command="${command}"，${detail}）`, "warn");
      }
      const tail = this.stderrText.trim();
      const reason = `MCP server "${this.config.name}" 已退出（${detail}）${tail ? `：${tail}` : ""}`;
      // The process is gone: drop the stale child reference, fail pending
      // work with the REAL reason first (dropClient's close() would
      // otherwise overwrite it with a generic "已关闭"), then notify broker.
      if (this.child === child) this.child = null;
      this.failAll(new Error(reason));
      this.markDead(reason);
    });
  }

  private write(message: JsonRpcMessage): void {
    const stdin = this.child?.stdin;
    if (!stdin?.writable) return;
    stdin.write(`${JSON.stringify(message)}\n`);
  }

  private onData(chunk: string): void {
    // Drop a single oversized chunk BEFORE concatenating it: a server that
    // floods stdout with a line that never ends must not grow `buffer` without
    // bound (and re-scan it quadratically on every chunk).
    if (Buffer.byteLength(chunk, "utf8") > MAX_NDJSON_FRAME_BYTES) {
      this.reportOversizedFrame();
      return;
    }
    this.buffer += chunk;
    let index = this.buffer.indexOf("\n");
    while (index >= 0) {
      const line = this.buffer.slice(0, index).trim();
      this.buffer = this.buffer.slice(index + 1);
      if (line) this.onLine(line);
      index = this.buffer.indexOf("\n");
    }
    // Complete lines are drained; only a partial frame is left in `buffer`.
    if (Buffer.byteLength(this.buffer, "utf8") > MAX_NDJSON_FRAME_BYTES) {
      this.reportOversizedFrame();
    }
  }

  private reportOversizedFrame(): void {
    this.buffer = "";
    this.log?.("warn", `MCP server "${this.config.name}" 的 NDJSON 行超过 8MB 上限，已丢弃`);
  }

  private onLine(line: string): void {
    let message: JsonRpcMessage;
    try {
      message = JSON.parse(line) as JsonRpcMessage;
    } catch {
      return;
    }
    // server→client request (method + id): hand it to the broker instead of
    // silently dropping it. Notifications (method, no id) stay ignored.
    if (typeof message.method === "string" && message.id !== undefined && message.id !== null) {
      this.inboundHandler?.(message);
      return;
    }
    if (typeof message.id !== "number") return;
    const pending = this.pending.get(message.id);
    if (!pending) return;
    this.pending.delete(message.id);
    clearTimeout(pending.timer);
    try {
      pending.resolve(readJsonRpcResponse(message, message.id));
    } catch (error) {
      pending.reject(error instanceof Error ? error : new Error(messageOf(error)));
    }
  }

  private failAll(error: Error): void {
    for (const pending of this.pending.values()) {
      clearTimeout(pending.timer);
      pending.reject(error);
    }
    this.pending.clear();
  }
}

// ---------------------------------------------------------------------------
// Upstream: HTTP (streamable) + legacy SSE
// ---------------------------------------------------------------------------

function postJsonRpc(
  url: string,
  payload: JsonRpcMessage,
  headers: Record<string, string>,
  timeoutMs: number,
): Promise<HttpRawResponse> {
  const target = new URL(url);
  const body = JSON.stringify(payload);
  const requestFn = target.protocol === "https:" ? httpsRequest : httpRequest;
  return new Promise<HttpRawResponse>((resolve, reject) => {
    const request = requestFn(
      {
        protocol: target.protocol,
        hostname: target.hostname,
        port: target.port,
        path: `${target.pathname}${target.search}`,
        method: "POST",
        headers: {
          ...headers,
          "content-type": "application/json",
          "content-length": Buffer.byteLength(body),
        },
        timeout: timeoutMs,
      },
      (response) => {
        const chunks: Buffer[] = [];
        let size = 0;
        response.on("data", (chunk: Buffer) => {
          size += chunk.length;
          if (size > MAX_UPSTREAM_BODY_BYTES) {
            request.destroy(new Error("MCP 响应体超过 8MB 上限"));
            return;
          }
          chunks.push(chunk);
        });
        response.on("end", () => {
          resolve({
            status: response.statusCode ?? 0,
            headers: response.headers,
            body: Buffer.concat(chunks).toString("utf8"),
          });
        });
        response.on("error", reject);
      },
    );
    request.on("timeout", () => request.destroy(new Error(`MCP 请求超时（${timeoutMs}ms）`)));
    request.on("error", reject);
    request.end(body);
  });
}

class HttpUpstreamClient implements UpstreamClient {
  initResult: unknown = null;
  private nextId = 1;
  private sessionId: string | null = null;
  private protocolVersion: string | null = null;

  constructor(
    private readonly config: McpBrokerServerConfig,
    private readonly timeoutMs: number,
  ) {}

  async initialize(): Promise<void> {
    const result = (await this.request("initialize", INITIALIZE_PARAMS)) as {
      protocolVersion?: unknown;
    } | null;
    this.initResult = result;
    this.protocolVersion =
      typeof result?.protocolVersion === "string" ? result.protocolVersion : null;
    this.notify("notifications/initialized");
  }

  async request(method: string, params: unknown): Promise<unknown> {
    const id = this.nextId++;
    const response = await this.post({ jsonrpc: "2.0", id, method, params });
    if (response.status < 200 || response.status >= 300) {
      throw new Error(
        `MCP server "${this.config.name}" 返回 HTTP ${response.status}: ${response.body.slice(0, 500)}`,
      );
    }
    const sessionId = response.headers["mcp-session-id"];
    if (typeof sessionId === "string") this.sessionId = sessionId;
    const contentType = String(response.headers["content-type"] ?? "");
    if (contentType.includes("text/event-stream")) {
      const { events } = drainSseEvents(response.body);
      for (const event of events) {
        try {
          const parsed = JSON.parse(event.data) as JsonRpcMessage;
          if (parsed.id === id) return readJsonRpcResponse(parsed, id);
        } catch (error) {
          if (error instanceof Error && error.message.startsWith("MCP error")) throw error;
        }
      }
      throw new Error(`MCP server "${this.config.name}" 的 SSE 响应里没有匹配的结果`);
    }
    if (!response.body.trim()) {
      throw new Error(`MCP server "${this.config.name}" 返回了空响应`);
    }
    return parseJsonRpcBody(response.body, id);
  }

  notify(method: string, params?: unknown): void {
    void this.post(params === undefined ? { jsonrpc: "2.0", method } : { jsonrpc: "2.0", method, params })
      .catch(() => undefined);
  }

  sendRaw(message: JsonRpcMessage): void {
    void this.post(message).catch(() => undefined);
  }

  /** Streamable-HTTP has no persistent server→client channel in this broker
   * (no SSE GET stream — 405 is deliberate), so there is nothing to receive. */
  onInboundRequest(_handler: (message: JsonRpcMessage) => void): void {
    // Intentionally a no-op: don't pretend an inbound channel exists.
  }

  /** Streamable-HTTP is stateless here (no persistent socket to die). */
  isAlive(): boolean {
    return true;
  }

  close(): Promise<void> {
    return Promise.resolve();
  }

  private post(payload: JsonRpcMessage): Promise<HttpRawResponse> {
    const url = this.config.url;
    if (!url) throw new Error(`MCP server "${this.config.name}" 缺少 url`);
    const headers: Record<string, string> = {
      ...this.config.headers,
      accept: "application/json, text/event-stream",
    };
    if (this.sessionId) headers["mcp-session-id"] = this.sessionId;
    if (this.protocolVersion) headers["mcp-protocol-version"] = this.protocolVersion;
    return postJsonRpc(url, payload, headers, this.timeoutMs);
  }
}

class SseUpstreamClient implements UpstreamClient {
  initResult: unknown = null;
  onDeath?: (reason: string) => void;
  private endpoint: string | null = null;
  private dead = false;
  private nextId = 1;
  private inboundHandler: ((message: JsonRpcMessage) => void) | null = null;
  private readonly pending = new Map<
    number,
    { resolve: (value: unknown) => void; reject: (error: Error) => void; timer: NodeJS.Timeout }
  >();
  private streamRequest: ReturnType<typeof httpRequest> | null = null;
  private buffer = "";

  constructor(
    private readonly config: McpBrokerServerConfig,
    private readonly timeoutMs: number,
    private readonly log?: (level: "info" | "warn" | "error", message: string) => void,
  ) {}

  isAlive(): boolean {
    return !this.dead && Boolean(this.endpoint);
  }

  private markDead(reason: string): void {
    if (this.dead) return;
    this.dead = true;
    this.endpoint = null;
    this.onDeath?.(reason);
  }

  async initialize(): Promise<void> {
    await this.openStream();
    const result = await this.request("initialize", INITIALIZE_PARAMS);
    this.initResult = result;
    this.notify("notifications/initialized");
  }

  request(method: string, params: unknown): Promise<unknown> {
    const id = this.nextId++;
    return new Promise<unknown>((resolve, reject) => {
      const endpoint = this.endpoint;
      if (!endpoint) {
        reject(
          this.dead
            ? deadTransportError(`MCP server "${this.config.name}" 的 SSE 传输已关闭`)
            : new Error(`MCP server "${this.config.name}" 的 SSE 端点尚未就绪`),
        );
        return;
      }
      const timer = setTimeout(() => {
        this.pending.delete(id);
        reject(new Error(`MCP server "${this.config.name}" 在 ${this.timeoutMs}ms 内没有响应 ${method}`));
      }, this.timeoutMs);
      timer.unref?.();
      this.pending.set(id, { resolve, reject, timer });
      void postJsonRpc(endpoint, { jsonrpc: "2.0", id, method, params }, this.config.headers, this.timeoutMs)
        .then((response) => {
          if (response.status < 200 || response.status >= 300) {
            const pending = this.pending.get(id);
            if (!pending) return;
            this.pending.delete(id);
            clearTimeout(pending.timer);
            pending.reject(
              new Error(
                `MCP server "${this.config.name}" 返回 HTTP ${response.status}: ${response.body.slice(0, 500)}`,
              ),
            );
          }
        })
        .catch((error: unknown) => {
          const pending = this.pending.get(id);
          if (!pending) return;
          this.pending.delete(id);
          clearTimeout(pending.timer);
          pending.reject(error instanceof Error ? error : new Error(messageOf(error)));
        });
    });
  }

  notify(method: string, params?: unknown): void {
    const endpoint = this.endpoint;
    if (!endpoint) return;
    void postJsonRpc(
      endpoint,
      params === undefined ? { jsonrpc: "2.0", method } : { jsonrpc: "2.0", method, params },
      this.config.headers,
      this.timeoutMs,
    ).catch(() => undefined);
  }

  sendRaw(message: JsonRpcMessage): void {
    const endpoint = this.endpoint;
    if (!endpoint) return;
    void postJsonRpc(endpoint, message, this.config.headers, this.timeoutMs).catch(() => undefined);
  }

  onInboundRequest(handler: (message: JsonRpcMessage) => void): void {
    this.inboundHandler = handler;
  }

  async close(): Promise<void> {
    this.streamRequest?.destroy();
    this.streamRequest = null;
    for (const pending of this.pending.values()) {
      clearTimeout(pending.timer);
      pending.reject(new Error(`MCP server "${this.config.name}" 已关闭`));
    }
    this.pending.clear();
  }

  private openStream(): Promise<void> {
    const url = this.config.url;
    if (!url) return Promise.reject(new Error(`MCP server "${this.config.name}" 缺少 url`));
    const target = new URL(url);
    const requestFn = target.protocol === "https:" ? httpsRequest : httpRequest;
    return new Promise<void>((resolve, reject) => {
      let settled = false;
      let timer: ReturnType<typeof setTimeout> | undefined;
      const finish = (error?: Error): void => {
        if (settled) return;
        settled = true;
        // Every exit path (non-2xx, stream end/error, request error, bad
        // endpoint, timeout) lands here — never leave the handshake timer
        // armed once the promise has settled.
        if (timer !== undefined) clearTimeout(timer);
        if (error) reject(error);
        else resolve();
      };
      timer = setTimeout(
        () => finish(new Error(`MCP server "${this.config.name}" 的 SSE 握手超时`)),
        this.timeoutMs,
      );
      timer.unref?.();
      const request = requestFn(
        {
          protocol: target.protocol,
          hostname: target.hostname,
          port: target.port,
          path: `${target.pathname}${target.search}`,
          method: "GET",
          headers: { ...this.config.headers, accept: "text/event-stream" },
          timeout: this.timeoutMs,
        },
        (response) => {
          if ((response.statusCode ?? 0) < 200 || (response.statusCode ?? 0) >= 300) {
            finish(new Error(`MCP server "${this.config.name}" 的 SSE 连接返回 HTTP ${response.statusCode}`));
            response.resume();
            return;
          }
          response.setEncoding("utf8");
          response.on("data", (chunk: string) => {
            // Same 8MB cap as the stdio frame buffer: a server that streams
            // text without an event delimiter must not grow `buffer` forever.
            if (Buffer.byteLength(chunk, "utf8") > MAX_NDJSON_FRAME_BYTES) {
              this.reportOversizedFrame();
              return;
            }
            this.buffer += chunk;
            if (Buffer.byteLength(this.buffer, "utf8") > MAX_NDJSON_FRAME_BYTES) {
              this.reportOversizedFrame();
              return;
            }
            const { events, rest } = drainSseEvents(this.buffer);
            this.buffer = rest;
            for (const event of events) {
              if (event.event === "endpoint") {
                try {
                  this.endpoint = new URL(event.data, target).toString();
                } catch (error) {
                  finish(new Error(`无法解析 SSE endpoint: ${messageOf(error)}`));
                  return;
                }
                finish();
              } else if (event.event === "message") {
                this.onMessage(event.data);
              }
            }
          });
          response.on("end", () => {
            if (settled) this.markDead(`MCP server "${this.config.name}" 的 SSE 流已结束`);
            finish(new Error(`MCP server "${this.config.name}" 的 SSE 流已结束`));
          });
          response.on("error", (error) => {
            if (settled) this.markDead(`MCP server "${this.config.name}" 的 SSE 流出错：${messageOf(error)}`);
            finish(error);
          });
        },
      );
      request.on("error", (error) => finish(error));
      request.end();
      this.streamRequest = request;
    });
  }

  private reportOversizedFrame(): void {
    this.buffer = "";
    this.log?.("warn", `MCP server "${this.config.name}" 的 SSE 帧超过 8MB 上限，已丢弃`);
  }

  private onMessage(data: string): void {
    let message: JsonRpcMessage;
    try {
      message = JSON.parse(data) as JsonRpcMessage;
    } catch {
      return;
    }
    if (typeof message.method === "string" && message.id !== undefined && message.id !== null) {
      this.inboundHandler?.(message);
      return;
    }
    if (typeof message.id !== "number") return;
    const pending = this.pending.get(message.id);
    if (!pending) return;
    this.pending.delete(message.id);
    clearTimeout(pending.timer);
    try {
      pending.resolve(readJsonRpcResponse(message, message.id));
    } catch (error) {
      pending.reject(error instanceof Error ? error : new Error(messageOf(error)));
    }
  }
}

// ---------------------------------------------------------------------------
// Upstream: WebSocket (one shared connection, injectable constructor)
// ---------------------------------------------------------------------------

/** Minimal ws surface the broker uses; duck-typed so a fake impl works too. */
interface WsLike {
  readyState?: number;
  on?: (event: string, listener: (arg?: unknown) => void) => unknown;
  addEventListener?: (event: string, listener: (event?: unknown) => void) => unknown;
  send: (data: string) => unknown;
  close: () => unknown;
  terminate?: () => unknown;
}
type WsCtor = new (url: string, options?: { headers?: Record<string, string> }) => WsLike;

function resolveWsCtor(injected: unknown): WsCtor {
  const ctor = injected !== undefined ? injected : WebSocket;
  if (typeof ctor !== "function") {
    throw new Error("MCP broker: WebSocket 构造器不可用（请注入 WebSocketImpl）");
  }
  return ctor as WsCtor;
}

/** Register an event on both the ws `.on` and WHATWG `addEventListener` APIs. */
function attachWs(ws: WsLike, event: string, listener: (arg?: unknown) => void): void {
  if (typeof ws.on === "function") {
    ws.on(event, (arg?: unknown) => listener(arg));
    return;
  }
  if (typeof ws.addEventListener === "function") {
    ws.addEventListener(event, (ev?: unknown) => {
      if (event === "message" && ev !== null && typeof ev === "object") {
        listener((ev as { data?: unknown })["data"]);
      } else {
        listener(ev);
      }
    });
  }
}

function wsFrameText(data: unknown): string | null {
  if (Buffer.isBuffer(data)) return data.toString("utf8");
  return typeof data === "string" ? data : null;
}

class WebSocketUpstreamClient implements UpstreamClient {
  initResult: unknown = null;
  onDeath?: (reason: string) => void;
  private ws: WsLike | null = null;
  private dead = false;
  private nextId = 1;
  private inboundHandler: ((message: JsonRpcMessage) => void) | null = null;
  private readonly pending = new Map<
    number,
    { resolve: (value: unknown) => void; reject: (error: Error) => void; timer: NodeJS.Timeout }
  >();

  constructor(
    private readonly config: McpBrokerServerConfig,
    private readonly timeoutMs: number,
    private readonly webSocketImpl: unknown,
  ) {}

  isAlive(): boolean {
    return (
      !this.dead &&
      Boolean(this.ws) &&
      (this.ws?.readyState === undefined || this.ws?.readyState === 1)
    );
  }

  private markDead(reason: string): void {
    if (this.dead) return;
    this.dead = true;
    this.onDeath?.(reason);
  }

  async initialize(): Promise<void> {
    await this.open();
    const result = await this.request("initialize", INITIALIZE_PARAMS);
    this.initResult = result;
    this.notify("notifications/initialized");
  }

  request(method: string, params: unknown): Promise<unknown> {
    const id = this.nextId++;
    return new Promise<unknown>((resolve, reject) => {
      if (!this.ws) {
        reject(deadTransportError(`MCP server "${this.config.name}" 的 websocket 未连接`));
        return;
      }
      const timer = setTimeout(() => {
        this.pending.delete(id);
        reject(new Error(`MCP server "${this.config.name}" 在 ${this.timeoutMs}ms 内没有响应 ${method}`));
      }, this.timeoutMs);
      timer.unref?.();
      this.pending.set(id, { resolve, reject, timer });
      this.write({ jsonrpc: "2.0", id, method, params });
    });
  }

  notify(method: string, params?: unknown): void {
    this.write(params === undefined ? { jsonrpc: "2.0", method } : { jsonrpc: "2.0", method, params });
  }

  sendRaw(message: JsonRpcMessage): void {
    this.write(message);
  }

  onInboundRequest(handler: (message: JsonRpcMessage) => void): void {
    this.inboundHandler = handler;
  }

  async close(): Promise<void> {
    this.dead = true;
    this.failAll(new Error(`MCP server "${this.config.name}" 已关闭`));
    const ws = this.ws;
    this.ws = null;
    if (ws) {
      try {
        ws.close();
      } catch {
        // best effort
      }
    }
  }

  private write(message: JsonRpcMessage): void {
    const ws = this.ws;
    if (!ws) return;
    try {
      ws.send(JSON.stringify(message));
    } catch (error) {
      this.failAll(error instanceof Error ? error : new Error(messageOf(error)));
    }
  }

  private open(): Promise<void> {
    const url = this.config.url;
    if (!url) return Promise.reject(new Error(`MCP server "${this.config.name}" 缺少 url`));
    let Ctor: WsCtor;
    try {
      Ctor = resolveWsCtor(this.webSocketImpl);
    } catch (error) {
      return Promise.reject(error instanceof Error ? error : new Error(messageOf(error)));
    }
    let ws: WsLike;
    try {
      ws = new Ctor(url, { headers: this.config.headers });
    } catch (error) {
      return Promise.reject(error instanceof Error ? error : new Error(messageOf(error)));
    }
    this.ws = ws;
    // Attach frames early: a fake server may push the first frame right after
    // connect, before the `open` promise settles.
    attachWs(ws, "message", (arg?: unknown) => this.onFrame(arg));
    return new Promise<void>((resolve, reject) => {
      let settled = false;
      let timer: ReturnType<typeof setTimeout> | undefined;
      const succeed = (): void => {
        if (settled) return;
        settled = true;
        if (timer !== undefined) clearTimeout(timer);
        resolve();
      };
      const fail = (error: unknown): void => {
        if (settled) return;
        settled = true;
        this.dead = true;
        if (timer !== undefined) clearTimeout(timer);
        if (this.ws === ws) this.ws = null;
        // A failed handshake must not leak the socket: after `this.ws` is
        // cleared, `close()` can no longer reach it.
        try {
          if (typeof ws.terminate === "function") ws.terminate();
          else ws.close();
        } catch {
          // best effort
        }
        reject(error instanceof Error ? error : new Error(messageOf(error)));
      };
      timer = setTimeout(() => {
        fail(new Error(`MCP server "${this.config.name}" 的 websocket 连接超时（${this.timeoutMs}ms）`));
      }, this.timeoutMs);
      timer.unref?.();
      attachWs(ws, "open", () => succeed());
      attachWs(ws, "error", (arg?: unknown) => {
        if (!settled) {
          fail(arg);
          return;
        }
        if (this.ws === ws) this.ws = null;
        const reason = `MCP server "${this.config.name}" 的 websocket 出错：${messageOf(arg)}`;
        this.markDead(reason);
        this.failAll(new Error(reason));
      });
      attachWs(ws, "close", (arg?: unknown) => {
        if (!settled) {
          fail(arg ?? new Error(`MCP server "${this.config.name}" 的 websocket 已关闭`));
          return;
        }
        if (this.ws === ws) this.ws = null;
        const reason = `MCP server "${this.config.name}" 的 websocket 已断开`;
        this.markDead(reason);
        this.failAll(new Error(reason));
      });
      // A fake impl may start already OPEN (readyState === 1).
      if (ws.readyState === 1) succeed();
    });
  }

  private onFrame(arg?: unknown): void {
    const text = wsFrameText(arg);
    if (text === null) return;
    let message: JsonRpcMessage;
    try {
      message = JSON.parse(text) as JsonRpcMessage;
    } catch {
      return;
    }
    if (typeof message.method === "string" && message.id !== undefined && message.id !== null) {
      this.inboundHandler?.(message);
      return;
    }
    if (typeof message.id !== "number") return;
    const pending = this.pending.get(message.id);
    if (!pending) return;
    this.pending.delete(message.id);
    clearTimeout(pending.timer);
    try {
      pending.resolve(readJsonRpcResponse(message, message.id));
    } catch (error) {
      pending.reject(error instanceof Error ? error : new Error(messageOf(error)));
    }
  }

  private failAll(error: Error): void {
    for (const pending of this.pending.values()) {
      clearTimeout(pending.timer);
      pending.reject(error);
    }
    this.pending.clear();
  }
}

// ---------------------------------------------------------------------------
// Broker
// ---------------------------------------------------------------------------

function createUpstreamClient(
  config: McpBrokerServerConfig,
  timeoutMs: number,
  defaultCwd: string | undefined,
  webSocketImpl: unknown,
  log?: (level: "info" | "warn" | "error", message: string) => void,
): UpstreamClient {
  if (config.type === "stdio") return new StdioUpstreamClient(config, timeoutMs, defaultCwd, log);
  if (config.type === "sse") return new SseUpstreamClient(config, timeoutMs, log);
  if (config.type === "websocket") return new WebSocketUpstreamClient(config, timeoutMs, webSocketImpl);
  return new HttpUpstreamClient(config, timeoutMs);
}

function readBody(request: IncomingMessage): Promise<string> {
  return new Promise<string>((resolve, reject) => {
    const chunks: Buffer[] = [];
    let size = 0;
    request.on("data", (chunk: Buffer) => {
      size += chunk.length;
      if (size > MAX_REQUEST_BODY_BYTES) {
        reject(new Error("请求体超过 8MB 上限"));
        request.destroy();
        return;
      }
      chunks.push(chunk);
    });
    request.on("end", () => resolve(Buffer.concat(chunks).toString("utf8")));
    request.on("error", reject);
  });
}

export class McpBroker {
  private readonly upstreams = new Map<string, UpstreamState>();
  private readonly token = randomUUID();
  private server: Server | null = null;
  private port = 0;
  private closed = false;
  private disposing: Promise<void> | null = null;
  private statusTimer: ReturnType<typeof setTimeout> | null = null;
  /** Single shared warm-up pass (in-flight or settled) for `prewarmAll`/`ready`. */
  private warmup: Promise<McpServerReadyResult[]> | null = null;

  private constructor(
    private readonly configs: McpBrokerServerConfig[],
    private readonly options: McpBrokerOptions,
    private readonly timeoutMs: number,
  ) {
    for (const config of configs) {
      this.upstreams.set(config.name, {
        config,
        client: null,
        connectingClient: null,
        connecting: null,
        error: null,
        tools: [],
        reconnectTimer: null,
      });
    }
  }

  static async start(options: McpBrokerOptions): Promise<McpBroker> {
    const { servers } = normalizeBrokerServers(options.servers);
    const broker = new McpBroker(servers, options, options.requestTimeoutMs ?? DEFAULT_REQUEST_TIMEOUT_MS);
    await broker.listen();
    return broker;
  }

  /** Loopback base URL (no trailing slash). */
  get baseUrl(): string {
    return `http://${this.options.host ?? "127.0.0.1"}:${this.port}`;
  }

  /** Names of the brokered servers, in configuration order. */
  names(): string[] {
    return this.configs.map((config) => config.name);
  }

  /** Entries to hand to a child's `session/new` (`mcpServers`). */
  sessionServers(): McpServer[] {
    return this.configs.map((config) => ({
      name: config.name,
      type: "http",
      url: `${this.baseUrl}/mcp/${encodeURIComponent(config.name)}`,
      headers: { [MCP_BROKER_TOKEN_HEADER]: this.token },
    }));
  }

  statuses(): McpBrokerStatus[] {
    return this.configs.map((config) => {
      const state = this.upstreams.get(config.name);
      // A cached-but-dead client is NOT connected: no false green light.
      const alive = Boolean(state?.client && state.client.isAlive());
      return {
        name: config.name,
        type: config.type,
        connected: alive,
        connecting: Boolean(state?.connecting && !alive),
        // Copy: callers (the panel) mutate their own view objects and must not
        // be able to reach the broker's cached declarations.
        tools: [...(state?.tools ?? [])],
        ...(state?.error ? { error: state.error } : {}),
      };
    });
  }

  /** Coalesce the burst of ensure() transitions (start → connected/failed →
   * tools cached) into one panel refresh so the card updates proactively
   * without flooding the webview with a message per micro-state. */
  private scheduleStatusChange(): void {
    if (this.closed || this.statusTimer) return;
    this.statusTimer = setTimeout(() => {
      this.statusTimer = null;
      try {
        this.options.onStatusChange?.();
      } catch {
        // A failing panel callback must never destabilize the broker.
      }
    }, 50);
    this.statusTimer.unref?.();
  }

  /**
   * Connect every upstream in the background (legacy alias).
   *
   * Failures are recorded and logged; they do NOT reject — a broken server
   * must not block child spawns, and its failure still surfaces on the first
   * request (and in `statuses()`). The bounded implementation lives in
   * {@link prewarmAll}; existing callers keep the same `Promise<void>` shape.
   */
  async prewarm(): Promise<void> {
    await this.prewarmAll();
  }

  /**
   * Awaitable, bounded warm-up for ALL non-disabled servers.
   *
   * Every server is connected + `tools/list`-ed concurrently; each one is
   * capped by `prewarmTimeoutMs` (30s by default) instead of the 300s
   * tool-call timeout. `Promise.allSettled` semantics: one slow or broken
   * upstream is reported but never blocks the others, and the returned array
   * has exactly one entry per configured server in configuration order.
   *
   * Coalesced: all callers (activation warm-up + every child dispatch) share
   * ONE in-flight/passed warm-up pass, so activation already paying the cost
   * makes later dispatches effectively instant.
   */
  prewarmAll(): Promise<McpServerReadyResult[]> {
    this.warmup ??= this.runWarmup();
    return this.warmup;
  }

  /** Wait until the shared warm-up pass has settled for every server. */
  ready(): Promise<McpServerReadyResult[]> {
    return this.prewarmAll();
  }

  private async runWarmup(): Promise<McpServerReadyResult[]> {
    const timeoutMs = this.options.prewarmTimeoutMs ?? DEFAULT_PREWARM_SERVER_TIMEOUT_MS;
    const outcomes = await Promise.allSettled(
      this.configs.map((config) => this.warmOne(config.name, timeoutMs)),
    );
    return outcomes.map((outcome, index) =>
      outcome.status === "fulfilled"
        ? outcome.value
        : {
            name: this.configs[index]?.name ?? `server#${index}`,
            ok: false,
            tools: [],
            error: messageOf(outcome.reason),
          },
    );
  }

  private async warmOne(name: string, timeoutMs: number): Promise<McpServerReadyResult> {
    const config = this.upstreams.get(name)?.config;
    const delays =
      config?.type === "stdio"
        ? (this.options.prewarmRetryDelaysMs ?? DEFAULT_PREWARM_RETRY_DELAYS_MS)
        : [];
    let lastError: unknown;
    for (let attempt = 0; attempt <= delays.length; attempt += 1) {
      let timer: ReturnType<typeof setTimeout> | undefined;
      let timedOut = false;
      const bounded = new Promise<never>((_, reject) => {
        timer = setTimeout(() => {
          timedOut = true;
          reject(new Error(`预热超过 ${timeoutMs}ms`));
        }, Math.max(0, timeoutMs));
        timer.unref?.();
      });
      try {
        await Promise.race([this.ensure(name), bounded]);
        return { name, ok: true, tools: [...(this.upstreams.get(name)?.tools ?? [])] };
      } catch (error) {
        lastError = error;
        const canRetry = !timedOut && !this.closed && attempt < delays.length;
        if (!canRetry) break;
        const delay = delays[attempt] ?? 0;
        this.options.log?.(
          "warn",
          formatBrokerError(
            name,
            `预热失败，${delay}ms 后第 ${attempt + 2} 次尝试：${messageOf(error)}`,
          ),
        );
        await new Promise<void>((resolve) => {
          const backoff = setTimeout(resolve, Math.max(0, delay));
          backoff.unref?.();
        });
      } finally {
        if (timer) clearTimeout(timer);
      }
    }
    const message = messageOf(lastError);
    this.options.log?.("error", `MCP broker: ${name} 预热失败：${message}`);
    return { name, ok: false, tools: [], error: message };
  }

  dispose(): Promise<void> {
    // Reentrant: all callers share one shutdown sequence. A second dispose()
    // never returns while the first is still tearing resources down.
    if (!this.disposing) this.disposing = this.shutdown();
    return this.disposing;
  }

  private async shutdown(): Promise<void> {
    this.closed = true;
    if (this.statusTimer) {
      clearTimeout(this.statusTimer);
      this.statusTimer = null;
    }
    const states = [...this.upstreams.values()];
    // Close settled clients AND clients still handshaking: an in-flight
    // ensure() has no `state.client` yet and would otherwise be leaked.
    const clients: UpstreamClient[] = [];
    for (const state of states) {
      if (state.reconnectTimer) {
        clearTimeout(state.reconnectTimer);
        state.reconnectTimer = null;
      }
      const settled = state.client;
      const handshaking = state.connectingClient;
      state.client = null;
      state.connectingClient = null;
      if (settled) clients.push(settled);
      if (handshaking && handshaking !== settled) clients.push(handshaking);
    }
    await Promise.all(clients.map((client) => client.close().catch(() => undefined)));
    // Let in-flight handshakes settle (their client was just closed, so pending
    // requests reject promptly) but never wait longer than the grace period.
    const inFlight = states
      .map((state) => state.connecting)
      .filter((promise): promise is Promise<UpstreamClient> => Boolean(promise));
    if (inFlight.length > 0) {
      await Promise.race([
        Promise.allSettled(inFlight),
        new Promise<void>((resolve) => {
          const timer = setTimeout(resolve, SERVER_CLOSE_TIMEOUT_MS);
          timer.unref?.();
        }),
      ]);
    }
    const server = this.server;
    this.server = null;
    if (server) {
      await new Promise<void>((resolve) => {
        let done = false;
        let timer: ReturnType<typeof setTimeout> | undefined;
        const finish = (): void => {
          if (done) return;
          done = true;
          if (timer !== undefined) clearTimeout(timer);
          resolve();
        };
        // server.close() waits for every existing connection; a lingering
        // keep-alive socket must not hang extension shutdown forever.
        timer = setTimeout(() => {
          try {
            server.closeAllConnections?.();
          } catch {
            // best effort
          }
          finish();
        }, SERVER_CLOSE_TIMEOUT_MS);
        timer.unref?.();
        try {
          server.close(finish);
        } catch {
          finish();
        }
      });
    }
  }

  private async listen(): Promise<void> {
    const server = createServer((request, response) => this.handleHttp(request, response));
    this.server = server;
    await new Promise<void>((resolve, reject) => {
      server.once("error", reject);
      server.listen(this.options.port ?? 0, this.options.host ?? "127.0.0.1", () => {
        server.off("error", reject);
        resolve();
      });
    });
    const address = server.address();
    this.port = typeof address === "object" && address ? address.port : 0;
  }

  private ensure(name: string): Promise<UpstreamClient> {
    const state = this.upstreams.get(name);
    if (!state) return Promise.reject(new Error(`未知的 MCP 服务器 "${name}"`));
    // Liveness gate: NEVER reuse a cached client whose child/socket has died.
    // Concurrent callers share the single rebuild via `state.connecting`.
    if (state.client && !state.client.isAlive()) {
      this.dropClient(state, name, `MCP server "${name}" 的上游连接已失效，正在重建`);
    }
    if (state.client) return Promise.resolve(state.client);
    if (!state.connecting) {
      // Announce "connecting" right away so the card shows a blue dot during
      // a slow handshake instead of a false red failure light.
      this.scheduleStatusChange();
      state.connecting = (async () => {
        const client = createUpstreamClient(
          state.config,
          this.timeoutMs,
          this.options.cwd,
          this.options.webSocketImpl,
          this.options.log,
        );
        state.connectingClient = client;
        // Death must invalidate the broker cache even after the handshake
        // settled (this exact instance — a rebuilt one must not be cleared).
        client.onDeath = (reason) => this.handleUpstreamDeath(name, client, reason);
        try {
          // Register BEFORE initialize: a fake server may push an inbound
          // request right after the handshake frame.
          client.onInboundRequest((message) => this.onUpstreamRequest(name, client, message));
          await client.initialize();
          // Cache the shared upstream's tool declarations ONCE. A `tools/list`
          // failure must not turn a healthy connection into a failure — keep the
          // connection with an honest empty listing (≈0 tokens) and log it.
          try {
            state.tools = toolViewsFromListing(await client.request("tools/list", {}));
          } catch (error) {
            const reason = `tools/list 失败：${messageOf(error)}`;
            this.options.log?.("warn", `MCP broker: ${name} ${reason}`);
            this.options.log?.(
              "error",
              formatBrokerError(name, reason, client.stderrTail?.()),
            );
            state.tools = [];
          }
          if (this.closed) {
            // dispose() landed during the handshake: do not adopt a client
            // whose sibling resources were already torn down.
            await client.close().catch(() => undefined);
            throw new Error(`MCP broker 已关闭，无法连接 "${name}"`);
          }
          state.client = client;
          state.error = null;
          this.scheduleStatusChange();
          return client;
        } catch (error) {
          // A failed handshake must release its child process / socket. Every
          // client's close() is idempotent, so dispose() may also call it.
          await client.close().catch(() => undefined);
          throw error;
        } finally {
          if (state.connectingClient === client) state.connectingClient = null;
          // The handshake promise is settled (success or failure): release the
          // coalescing slot so a later death can actually rebuild the client.
          state.connecting = null;
        }
      })()
        .catch((error: unknown) => {
          state.connecting = null;
          state.error = messageOf(error);
          if (state.config.type !== "stdio") {
            this.options.log?.("error", formatBrokerError(name, `连接失败：${state.error}`));
          }
          this.scheduleStatusChange();
          throw error instanceof Error ? error : new Error(state.error);
        });
    }
    return state.connecting;
  }

  /** An upstream died: drop ONLY this instance from the cache, surface the
   * reason, and schedule a bounded background reconnect. */
  private handleUpstreamDeath(name: string, client: UpstreamClient, reason: string): void {
    if (this.closed) return;
    const state = this.upstreams.get(name);
    if (!state) return;
    if (state.client === client) {
      this.dropClient(state, name, reason);
      return;
    }
    // Still handshaking: `ensure()`'s catch settles the promise; just record
    // the reason so `statuses()` stays honest in the meantime.
    if (state.connectingClient === client) {
      state.error = reason;
      this.scheduleStatusChange();
    }
  }

  /** Invalidate a cached client (dead transport) and rebuild later. Stale
   * tool declarations are cleared so the panel never shows them as live. */
  private dropClient(state: UpstreamState, name: string, reason: string): void {
    const client = state.client;
    if (client) {
      state.client = null;
      void client.close().catch(() => undefined);
    }
    state.tools = [];
    state.error = reason;
    this.scheduleStatusChange();
    this.scheduleReconnect(name);
  }

  /** Delayed, coalesced background reconnect. Failures are swallowed here:
   * the next downstream request surfaces any error via `statuses()`. */
  private scheduleReconnect(name: string): void {
    const state = this.upstreams.get(name);
    if (!state || this.closed || state.reconnectTimer) return;
    const delay = Math.max(0, this.options.reconnectDelayMs ?? DEFAULT_RECONNECT_DELAY_MS);
    state.reconnectTimer = setTimeout(() => {
      state.reconnectTimer = null;
      if (this.closed || state.client || state.connecting) return;
      void this.ensure(name).catch(() => undefined);
    }, delay);
    state.reconnectTimer.unref?.();
  }

  /**
   * Answer an upstream server→client request. This proves the receive/reply
   * channel end-to-end; it does NOT claim to route sampling/elicitation to a
   * real child CLI (that needs a fork-side handler and is a separate case).
   */
  private onUpstreamRequest(name: string, client: UpstreamClient, raw: JsonRpcMessage): void {
    const id = raw.id;
    if (typeof raw.method !== "string" || id === undefined || id === null) return;
    const request: McpUpstreamRequest = {
      method: raw.method,
      ...(raw.params !== undefined ? { params: raw.params } : {}),
      id,
    };
    let reply: McpUpstreamReply;
    try {
      reply = this.options.onUpstreamRequest?.(name, request);
    } catch (error) {
      reply = { error: { code: -32000, message: `上游请求处理失败：${messageOf(error)}` } };
    }
    const body =
      reply && typeof reply === "object"
        ? reply
        : raw.method === "ping"
          ? { result: {} }
          : { error: { code: -32601, message: `Method not found: ${raw.method}` } };
    client.sendRaw({ jsonrpc: "2.0", id, ...body });
  }

  private handleHttp(request: IncomingMessage, response: ServerResponse): void {
    void this.handleHttpAsync(request, response).catch((error: unknown) => {
      if (!response.headersSent) response.writeHead(500, { "content-type": "application/json" });
      response.end(
        JSON.stringify({
          jsonrpc: "2.0",
          id: null,
          error: { code: -32603, message: `MCP broker: ${messageOf(error)}` },
        }),
      );
    });
  }

  private async handleHttpAsync(request: IncomingMessage, response: ServerResponse): Promise<void> {
    if (request.method !== "POST") {
      // The streamable-HTTP client probes GET for a server→client stream and
      // treats 405 as "no stream" (probed in the vendored bundle), so a plain
      // 405 keeps it quiet instead of logging a connection error.
      response.writeHead(405, { allow: "POST" });
      response.end();
      return;
    }
    if (request.headers[MCP_BROKER_TOKEN_HEADER] !== this.token) {
      response.writeHead(401, { "content-type": "text/plain" });
      response.end("unauthorized");
      return;
    }
    const url = new URL(request.url ?? "/", this.baseUrl);
    const match = /^\/mcp\/([^/]+)$/.exec(url.pathname);
    if (!match) {
      response.writeHead(404, { "content-type": "text/plain" });
      response.end("not found");
      return;
    }
    const name = decodeURIComponent(match[1] ?? "");
    const body = await readBody(request);
    let parsed: unknown;
    try {
      parsed = JSON.parse(body);
    } catch {
      response.writeHead(400, { "content-type": "text/plain" });
      response.end("invalid JSON");
      return;
    }
    const messages = Array.isArray(parsed) ? parsed : [parsed];
    const batch = Array.isArray(parsed);
    const responses: JsonRpcMessage[] = [];
    for (const message of messages) {
      const reply = await this.handleMessage(name, message);
      if (reply) responses.push(reply);
    }
    if (responses.length === 0) {
      response.writeHead(202);
      response.end();
      return;
    }
    response.writeHead(200, { "content-type": "application/json" });
    response.end(JSON.stringify(batch ? responses : responses[0]));
  }

  private async handleMessage(name: string, raw: unknown): Promise<JsonRpcMessage | null> {
    const message = asRecord(raw) as JsonRpcMessage | null;
    if (!message || typeof message.method !== "string") return null;
    const id = message.id;
    const isRequest = id !== undefined && id !== null;
    if (!isRequest) {
      // Notifications are fire-and-forget. `initialized` was already sent to
      // the upstream during the shared handshake, so it is NOT forwarded
      // again; other notifications (e.g. logging/setLevel) are best-effort.
      if (message.method === "notifications/initialized") return null;
      const state = this.upstreams.get(name);
      try {
        state?.client?.notify(message.method, message.params);
      } catch {
        // best-effort
      }
      return null;
    }
    if (!this.upstreams.has(name)) {
      return {
        jsonrpc: "2.0",
        id,
        error: { code: -32602, message: `未知的 MCP 服务器 "${name}"` },
      };
    }
    try {
      if (message.method === "ping") return { jsonrpc: "2.0", id, result: {} };
      let client = await this.ensure(name);
      if (message.method === "initialize") {
        // Stateless gateway: answer from the shared upstream handshake so the
        // second child does not re-initialize the server (MCP forbids it).
        return { jsonrpc: "2.0", id, result: client.initResult };
      }
      try {
        return {
          jsonrpc: "2.0",
          id,
          result: await client.request(message.method, message.params),
        };
      } catch (error) {
        // Retry ONLY a request that never reached a live transport. A pending
        // call killed by an exit has uncertain side effects and must fail
        // honestly — no silent double execution of a tool call.
        if (!isDeadTransportError(error)) throw error;
        const state = this.upstreams.get(name);
        if (state?.client === client) this.dropClient(state, name, messageOf(error));
        client = await this.ensure(name);
        return {
          jsonrpc: "2.0",
          id,
          result: await client.request(message.method, message.params),
        };
      }
    } catch (error) {
      return {
        jsonrpc: "2.0",
        id,
        error: { code: -32000, message: `MCP 服务器 "${name}" 不可用：${messageOf(error)}` },
      };
    }
  }
}
