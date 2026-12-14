/**
 * 同伴信箱（peer mailbox）阶段 1 单测：
 *  - loopback MCP server 的 token 校验与 peer_send 工具行为
 *  - 收件人校验（未知 / 自己 / 主会话 / 终态 / 跨 runId）
 *  - 单条 / 总量限额、redact、seq 单调、messageId 幂等
 *  - 宿主只给子会话注入、主会话不注入；dispose 释放端口
 */
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import {
  MAX_PEER_BODY_CHARS,
  PEER_SEND_MCP_SERVER_NAME,
  PEER_SEND_MCP_TOKEN_HEADER,
  PEER_SEND_TOOL_NAME,
  ackPeerMessages,
  appendPeerMessage,
  markPeerMessagesDelivered,
  peerMailboxDir,
  peerMailboxFileExists,
  peerMailboxFileName,
  readPeerMailbox,
  readPendingPeerMessages,
  startPeerMailboxMcpServer,
  toPeerMailboxConfig,
  type PeerMailboxServer,
  type PeerMailboxSessionRef,
} from "../src/panel/peer-mailbox.js";

interface RpcResult {
  status: number;
  json: Record<string, unknown> | null;
}

const cleanups: Array<() => Promise<void> | void> = [];
const dirs: string[] = [];

afterEach(async () => {
  while (cleanups.length > 0) {
    const cleanup = cleanups.shift();
    try {
      await cleanup?.();
    } catch {
      // stop() 幂等
    }
  }
  while (dirs.length > 0) {
    const dir = dirs.shift();
    if (dir) await rm(dir, { recursive: true, force: true });
  }
});

async function tempBase(): Promise<string> {
  const dir = await mkdtemp(path.join(tmpdir(), "peer-mailbox-"));
  dirs.push(dir);
  return dir;
}

const SESSIONS: PeerMailboxSessionRef[] = [
  { id: "child-a", runId: "run-1", mainSessionId: "main-1", status: "running" },
  { id: "child-b", runId: "run-1", mainSessionId: "main-1", status: "running" },
  { id: "child-c", runId: "run-2", mainSessionId: "main-1", status: "running" },
  { id: "child-done", runId: "run-1", mainSessionId: "main-1", status: "completed" },
];

async function startServer(
  baseDir: string,
  overrides: Partial<{ getSessions: () => PeerMailboxSessionRef[]; getMainSessionId: () => string | null }> = {},
): Promise<PeerMailboxServer> {
  const server = await startPeerMailboxMcpServer({
    baseDir,
    getSessions: overrides.getSessions ?? (() => SESSIONS),
    getMainSessionId: overrides.getMainSessionId ?? (() => "main-1"),
  });
  cleanups.push(() => server.stop());
  return server;
}

async function postRpc(
  server: PeerMailboxServer,
  body: unknown,
  token: string = server.token,
): Promise<RpcResult> {
  const response = await fetch(server.url, {
    method: "POST",
    headers: { "content-type": "application/json", [PEER_SEND_MCP_TOKEN_HEADER]: token },
    body: JSON.stringify(body),
  });
  const text = await response.text();
  let json: Record<string, unknown> | null = null;
  if (text) {
    try {
      json = JSON.parse(text) as Record<string, unknown>;
    } catch {
      // 非 JSON 错误路径
    }
  }
  return { status: response.status, json };
}

/** 用 fromId 对应的专用 token 调 peer_send。 */
function peerSendCall(fromId: string, server: PeerMailboxServer, toId: string, body: string, messageId?: string) {
  return {
    jsonrpc: "2.0",
    id: 1,
    method: "tools/call",
    params: {
      name: PEER_SEND_TOOL_NAME,
      arguments: { toId, body, ...(messageId ? { messageId } : {}) },
    },
  };
}

function resultText(json: RpcResult["json"]): string {
  const result = json?.result as { content?: { text?: string }[] } | undefined;
  return result?.content?.[0]?.text ?? "";
}

function isErrorResult(json: RpcResult["json"]): boolean {
  const result = json?.result as { isError?: boolean } | undefined;
  return result?.isError === true;
}

describe("peer-mailbox loopback MCP server", () => {
  it("advertises only peer_send with the required safety description", async () => {
    const base = await tempBase();
    const server = await startServer(base);
    const { status, json } = await postRpc(server, { jsonrpc: "2.0", id: 1, method: "tools/list" });
    expect(status).toBe(200);
    const tools = (json?.result as { tools?: { name: string; description: string }[] }).tools ?? [];
    expect(tools.map((t) => t.name)).toEqual([PEER_SEND_TOOL_NAME]);
    const desc = tools[0]?.description ?? "";
    expect(desc).toMatch(/SAME run/i);
    expect(desc).toMatch(/MUST NOT.*dispatch|MUST NOT.*spawn/i);
    expect(desc).toMatch(/secret/i);
    // 对齐 B 案运行中投递：非阻塞、启动/重试或下一个安全边界、不可达留信箱、已完成合并不可唤醒。
    expect(desc).toMatch(/non-blocking/i);
    expect(desc).toMatch(/startup \/ on a retry/i);
    expect(desc).toMatch(/next safe boundary/i);
    expect(desc).toMatch(/unreachable/i);
    expect(desc).toMatch(/mailbox/i);
    expect(desc).toMatch(/completed and been merged cannot be woken/i);
    // 名册 id 语义：toId 就是任务书名册里的 id: 字段，且必须同 runId 的兄弟。
    expect(desc).toContain("id:");
    expect(desc).toMatch(/peer roster/i);
    expect(desc).toMatch(/same runId/i);
    // 旧措辞（「对方尚未读取」）与超实现的「实时/立即」不得回归。
    expect(desc).not.toMatch(/does not read it yet/i);
    expect(desc).not.toMatch(/real[- ]?time|immediately|instant/i);
  });

  it("rejects a wrong token with 401 without touching the mailbox", async () => {
    const base = await tempBase();
    const server = await startServer(base);
    const { status } = await postRpc(server, { jsonrpc: "2.0", id: 1, method: "ping" }, "not-the-token");
    expect(status).toBe(401);
    expect(peerMailboxFileExists(base, "child-b")).toBe(false);
  });

  it("lands a valid JSON envelope on disk after a successful send", async () => {
    const base = await tempBase();
    const server = await startServer(base);
    const senderToken = server.registerSender("child-a");
    const { status, json } = await postRpc(server, peerSendCall("child-a", server, "child-b", "hello"), senderToken);
    expect(status).toBe(200);
    expect(isErrorResult(json)).toBe(false);
    const parsed = JSON.parse(resultText(json));
    expect(parsed).toMatchObject({ ok: true, toId: "child-b", seq: 1, deduplicated: false });
    expect(typeof parsed.messageId).toBe("string");

    expect(peerMailboxFileExists(base, "child-b")).toBe(true);
    const raw = await readFile(path.join(peerMailboxDir(base), peerMailboxFileName("child-b")), "utf8");
    const diskJson = JSON.parse(raw); // JSON 合法
    expect(diskJson.version).toBe(1);
    expect(diskJson.envelopes).toHaveLength(1);
    expect(diskJson.envelopes[0]).toMatchObject({
      messageId: parsed.messageId,
      fromId: "child-a",
      toId: "child-b",
      seq: 1,
      body: "hello",
    });
    expect(typeof diskJson.envelopes[0].ts).toBe("number");
  });

  it("uses the token-mapped fromId, not a caller-supplied identity", async () => {
    const base = await tempBase();
    const server = await startServer(base);
    const senderToken = server.registerSender("child-a");
    await postRpc(server, peerSendCall("child-a", server, "child-b", "from a"), senderToken);
    const [env] = await readPeerMailbox(base, "child-b");
    expect(env?.fromId).toBe("child-a");
  });

  it("rejects unknown, self, main-session, terminal and cross-run recipients", async () => {
    const base = await tempBase();
    const server = await startServer(base);
    const senderToken = server.registerSender("child-a");
    for (const [toId, hint] of [
      ["ghost", "unknown recipient"],
      ["child-a", "yourself"],
      ["main-1", "main session"],
      ["child-done", "terminal"],
      ["child-c", "same runId"],
    ] as const) {
      const { status, json } = await postRpc(server, peerSendCall("child-a", server, toId, "hi"), senderToken);
      expect(status).toBe(200);
      expect(isErrorResult(json)).toBe(true);
      expect(resultText(json)).toMatch(new RegExp(hint, "i"));
    }
    expect(await readPeerMailbox(base, "child-b")).toHaveLength(0);
    expect(peerMailboxFileExists(base, "ghost")).toBe(false);
  });

  it("rejects empty and oversized single bodies with an explicit reason", async () => {
    const base = await tempBase();
    const server = await startServer(base);
    const senderToken = server.registerSender("child-a");
    const empty = await postRpc(server, peerSendCall("child-a", server, "child-b", "  "), senderToken);
    expect(isErrorResult(empty.json)).toBe(true);
    expect(resultText(empty.json)).toMatch(/non-empty/i);

    const tooLong = await postRpc(
      server,
      peerSendCall("child-a", server, "child-b", "x".repeat(MAX_PEER_BODY_CHARS + 1)),
      senderToken,
    );
    expect(isErrorResult(tooLong.json)).toBe(true);
    expect(resultText(tooLong.json)).toMatch(/2000 characters/);
    expect(await readPeerMailbox(base, "child-b")).toHaveLength(0);
  });

  it("enforces the per-recipient pending total cap", async () => {
    const base = await tempBase();
    const server = await startServer(base);
    const senderToken = server.registerSender("child-a");
    // 4 条 2000 字 = 8000，刚好到上限（第 5 条必然超）。
    for (let i = 0; i < 4; i++) {
      const res = await postRpc(
        server,
        peerSendCall("child-a", server, "child-b", "x".repeat(MAX_PEER_BODY_CHARS), `m-${i}`),
        senderToken,
      );
      expect(isErrorResult(res.json)).toBe(false);
    }
    const over = await postRpc(server, peerSendCall("child-a", server, "child-b", "y", "m-over"), senderToken);
    expect(isErrorResult(over.json)).toBe(true);
    expect(resultText(over.json)).toMatch(/pending total exceeds 8000/);
    expect(await readPeerMailbox(base, "child-b")).toHaveLength(4);
  });

  it("redacts credential-shaped substrings before writing to disk", async () => {
    const base = await tempBase();
    const server = await startServer(base);
    const senderToken = server.registerSender("child-a");
    const secret = "sk-ant-abcdefghijklmnopqrstuvwx";
    const res = await postRpc(
      server,
      peerSendCall("child-a", server, "child-b", `key=${secret} ok`),
      senderToken,
    );
    expect(isErrorResult(res.json)).toBe(false);
    const [env] = await readPeerMailbox(base, "child-b");
    expect(env?.body).not.toContain(secret);
    expect(env?.body).toContain("«redacted»");
  });

  it("increments seq monotonically per recipient", async () => {
    const base = await tempBase();
    const server = await startServer(base);
    const senderToken = server.registerSender("child-a");
    for (let i = 0; i < 3; i++) {
      await postRpc(server, peerSendCall("child-a", server, "child-b", `msg-${i}`, `seq-${i}`), senderToken);
    }
    const envelopes = await readPeerMailbox(base, "child-b");
    expect(envelopes.map((e) => e.seq)).toEqual([1, 2, 3]);
    // 不同收件人的 seq 各自独立
    await postRpc(server, peerSendCall("child-a", server, "child-c-run2", "m"), senderToken);
    // child-c 属不同 runId，换用同 runId 的第二个兄弟验证独立 seq
    const res = await postRpc(server, peerSendCall("child-b", server, "child-a", "back"), server.registerSender("child-b"));
    expect(isErrorResult(res.json)).toBe(false);
    expect((await readPeerMailbox(base, "child-a"))[0]?.seq).toBe(1);
  });

  it("dedupes a repeated messageId without storing a second envelope", async () => {
    const base = await tempBase();
    const server = await startServer(base);
    const senderToken = server.registerSender("child-a");
    const first = await postRpc(server, peerSendCall("child-a", server, "child-b", "v1", "same-id"), senderToken);
    expect(JSON.parse(resultText(first.json)).deduplicated).toBe(false);
    const second = await postRpc(server, peerSendCall("child-a", server, "child-b", "v2", "same-id"), senderToken);
    expect(JSON.parse(resultText(second.json)).deduplicated).toBe(true);
    const envelopes = await readPeerMailbox(base, "child-b");
    expect(envelopes).toHaveLength(1);
    expect(envelopes[0]?.body).toBe("v1");
    expect(envelopes[0]?.seq).toBe(1);
  });

  it("shared placeholder token has no sender identity and cannot send", async () => {
    const base = await tempBase();
    const server = await startServer(base);
    const { status, json } = await postRpc(server, peerSendCall("child-a", server, "child-b", "hi"));
    expect(status).toBe(200);
    expect(json?.error).toMatchObject({ message: expect.stringMatching(/unauthenticated sender/i) });
  });

  it("toPeerMailboxConfig carries the per-child token in the header", () => {
    const fake = { url: "http://127.0.0.1:1234/mcp", token: "shared" };
    const config = toPeerMailboxConfig(fake, "child-a-token");
    expect(config.name).toBe(PEER_SEND_MCP_SERVER_NAME);
    expect(config.headers?.[PEER_SEND_MCP_TOKEN_HEADER]).toBe("child-a-token");
  });

  it("releases the port on stop (idempotent)", async () => {
    const base = await tempBase();
    const server = await startServer(base);
    const url = server.url;
    await server.stop();
    await server.stop();
    await expect(fetch(url, { method: "POST" })).rejects.toThrow();
  });
});

describe("peer-mailbox stage-2 read / delivery / ack", () => {
  it("reads pending envelopes in seq order and marks delivery idempotently per attempt", async () => {
    const base = await tempBase();
    for (const [i, body] of ["first", "second", "third"].entries()) {
      const res = await appendPeerMessage(base, {
        messageId: `m-${i}`,
        fromId: "child-a",
        toId: "child-b",
        body,
      });
      expect(res.ok).toBe(true);
    }
    const pending = await readPendingPeerMessages(base, "child-b", 1);
    expect(pending.map((env) => env.seq)).toEqual([1, 2, 3]);
    expect(pending.map((env) => env.body)).toEqual(["first", "second", "third"]);

    const marked = await markPeerMessagesDelivered(base, "child-b", ["m-0", "m-1"], 1);
    expect(marked.map((env) => env.messageId)).toEqual(["m-0", "m-1"]);
    expect(marked.every((env) => env.delivery?.attempt === 1)).toBe(true);
    // 同一 attempt 不再返回已投递的两条。
    expect((await readPendingPeerMessages(base, "child-b", 1)).map((env) => env.messageId)).toEqual(["m-2"]);
    // 重复 mark 不改时间、不重复写（幂等）。
    const before = await readPeerMailbox(base, "child-b");
    const again = await markPeerMessagesDelivered(base, "child-b", ["m-0", "m-1"], 1);
    const after = await readPeerMailbox(base, "child-b");
    expect(again.map((env) => env.messageId)).toEqual(["m-0", "m-1"]);
    expect(after).toEqual(before);
  });

  it("re-delivers unacked messages on a new attempt and acks only delivered ids idempotently", async () => {
    const base = await tempBase();
    await appendPeerMessage(base, { messageId: "m1", fromId: "child-a", toId: "child-b", body: "v1" });
    await appendPeerMessage(base, { messageId: "m2", fromId: "child-a", toId: "child-b", body: "v2" });
    await markPeerMessagesDelivered(base, "child-b", ["m1", "m2"], 1);
    // 第一次尝试 failed：没有 ack，新 attempt 重新投递两条。
    expect((await readPendingPeerMessages(base, "child-b", 2)).map((env) => env.messageId)).toEqual(["m1", "m2"]);
    await markPeerMessagesDelivered(base, "child-b", ["m1", "m2"], 2);

    // 不能 ack 本轮没投递的 id，也不能用错 attempt ack。
    expect(await ackPeerMessages(base, "child-b", ["missing"], 2)).toBe(0);
    expect(await ackPeerMessages(base, "child-b", ["m1"], 1)).toBe(0);
    // 正常完成：ack 两条；再 ack 是 no-op。
    expect(await ackPeerMessages(base, "child-b", ["m1", "m2"], 2)).toBe(2);
    expect(await ackPeerMessages(base, "child-b", ["m1", "m2"], 2)).toBe(0);
    expect(await readPendingPeerMessages(base, "child-b", 3)).toHaveLength(0);
    const stored = await readPeerMailbox(base, "child-b");
    expect(stored.map((env) => env.ack?.attempt)).toEqual([2, 2]);
    // ack 不丢正文 / 信封字段。
    expect(stored.map((env) => env.body)).toEqual(["v1", "v2"]);
  });

  it("isolates recipients and keeps redacted bodies on read", async () => {
    const base = await tempBase();
    await appendPeerMessage(base, { messageId: "to-b", fromId: "child-a", toId: "child-b", body: "for b" });
    await appendPeerMessage(base, { messageId: "to-c", fromId: "child-a", toId: "child-c", body: "for c" });
    await appendPeerMessage(base, {
      messageId: "secret",
      fromId: "child-a",
      toId: "child-b",
      body: "key=sk-ant-abcdefghijklmnopqrstuvwx",
    });
    const pendingB = await readPendingPeerMessages(base, "child-b");
    expect(pendingB.map((env) => env.body)).not.toContain("for c");
    expect(pendingB.some((env) => env.body.includes("«redacted»"))).toBe(true);
    expect(pendingB.some((env) => env.body.includes("sk-ant-"))).toBe(false);
    expect((await readPendingPeerMessages(base, "child-c")).map((env) => env.messageId)).toEqual(["to-c"]);
    expect(await readPendingPeerMessages(base, "child-a")).toHaveLength(0);
  });
});

describe("peer-mailbox storage helpers", () => {
  it("filename mapping is injective for ids with special characters", () => {
    expect(peerMailboxFileName("child-a")).toBe("child-a.json");
    expect(peerMailboxFileName("a/b")).not.toBe(peerMailboxFileName("a-b"));
    expect(peerMailboxFileName("a.b")).not.toBe(peerMailboxFileName("a-b"));
  });

  it("appendPeerMessage rejects a corrupt existing file safely (treated as empty)", async () => {
    const base = await tempBase();
    const dir = peerMailboxDir(base);
    const { mkdir, writeFile } = await import("node:fs/promises");
    await mkdir(dir, { recursive: true });
    await writeFile(path.join(dir, peerMailboxFileName("child-b")), "not-json", "utf8");
    const appended = await appendPeerMessage(base, {
      messageId: "m1",
      fromId: "child-a",
      toId: "child-b",
      body: "fresh",
    });
    expect(appended.ok).toBe(true);
    expect((await readPeerMailbox(base, "child-b"))[0]?.body).toBe("fresh");
  });
});
