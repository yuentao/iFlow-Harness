import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import {
  PEER_SEND_MCP_TOKEN_HEADER,
  PEER_SEND_TOOL_NAME,
  readPeerMailbox,
  startPeerMailboxMcpServer,
  type PeerEnvelope,
  type PeerMailboxServer,
  type PeerMailboxSessionRef,
} from "../src/panel/peer-mailbox.js";

const cleanups: Array<() => Promise<void>> = [];
const dirs: string[] = [];

afterEach(async () => {
  while (cleanups.length > 0) await cleanups.shift()?.();
  while (dirs.length > 0) {
    const dir = dirs.shift();
    if (dir) await rm(dir, { recursive: true, force: true });
  }
});

const SESSIONS: PeerMailboxSessionRef[] = [
  { id: "child-a", runId: "run-1", status: "running" },
  { id: "child-b", runId: "run-1", status: "running" },
];

describe("peer mailbox · onEnqueued 实时投递钩子", () => {
  it("落信箱后调用钩子，钩子同步抛错 / 异步拒绝都不改变 peer_send 成功语义", async () => {
    const baseDir = await mkdtemp(path.join(tmpdir(), "peer-hook-"));
    dirs.push(baseDir);
    const calls: PeerEnvelope[] = [];
    const server: PeerMailboxServer = await startPeerMailboxMcpServer({
      baseDir,
      getSessions: () => SESSIONS,
      getMainSessionId: () => "main-1",
      onEnqueued: (env) => {
        calls.push(env);
        if (env.body.includes("async")) return Promise.reject(new Error("async hook failed"));
        throw new Error("sync hook failed");
      },
    });
    cleanups.push(() => server.stop());
    const token = server.registerSender("child-a");

    async function send(messageId: string, body: string) {
      const response = await fetch(server.url, {
        method: "POST",
        headers: { "content-type": "application/json", [PEER_SEND_MCP_TOKEN_HEADER]: token },
        body: JSON.stringify({
          jsonrpc: "2.0",
          id: 1,
          method: "tools/call",
          params: { name: PEER_SEND_TOOL_NAME, arguments: { toId: "child-b", body, messageId } },
        }),
      });
      return (await response.json()) as { result?: { content?: { text?: string }[]; isError?: boolean } };
    }

    const first = await send("hook-1", "sync failure in hook");
    expect(first.result?.isError).toBeUndefined();
    expect(JSON.parse(first.result?.content?.[0]?.text ?? "{}")).toMatchObject({ ok: true, messageId: "hook-1" });

    const second = await send("hook-2", "async failure in hook");
    expect(second.result?.isError).toBeUndefined();
    await Promise.resolve();
    await Promise.resolve();

    expect(calls).toHaveLength(2);
    expect(calls.map((c) => c.messageId)).toEqual(["hook-1", "hook-2"]);
    expect(await readPeerMailbox(baseDir, "child-b")).toHaveLength(2);
  });
});
