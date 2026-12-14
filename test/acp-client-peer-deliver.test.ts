import path from "node:path";
import { fileURLToPath } from "node:url";
import { afterEach, describe, expect, it } from "vitest";
import { AcpClient } from "../src/acp/client.js";
import type { PeerDeliveryEnvelope } from "../src/acp/protocol.js";

const here = path.dirname(fileURLToPath(import.meta.url));
const mockAgent = path.join(here, "mock-acp-agent.mjs");
const clients: AcpClient[] = [];

afterEach(async () => {
  await Promise.all(clients.splice(0).map((c) => c.dispose()));
}, 20000);

function createClient(env: Record<string, string> = {}): AcpClient {
  const client = new AcpClient({ command: process.execPath, args: [mockAgent], cwd: here, env });
  clients.push(client);
  return client;
}

const envelope: PeerDeliveryEnvelope = {
  messageId: "deliver-1",
  fromId: "child-a",
  toId: "child-b",
  seq: 1,
  ts: 1700000000000,
  body: "fact: ready",
};

describe("AcpClient.deliverPeerMessage · B 案运行中投递", () => {
  it("Mod 存在时回传 accepted，并显式使用 10s 短超时", async () => {
    const client = createClient({ ACP_MOCK_PEER_DELIVERY: "on" });
    await client.connect();
    const calls: unknown[][] = [];
    Object.defineProperty(client, "peer", {
      configurable: true,
      value: {
        rejectAll: () => {},
        request: async (...args: unknown[]) => {
          calls.push(args);
          return { accepted: true };
        },
      },
    });
    await expect(client.deliverPeerMessage("mock-session-1", envelope)).resolves.toEqual({ accepted: true });
    expect(calls[0]?.[0]).toBe("_iflow/peer/deliver");
    expect(calls[0]?.[1]).toEqual({ sessionId: "mock-session-1", envelope });
    expect(calls[0]?.[2]).toBe(10000);
  });

  it("真实 mock agent 往返：accepted / disabled 原样透传", async () => {
    const on = createClient({ ACP_MOCK_PEER_DELIVERY: "on" });
    await on.connect();
    await expect(on.deliverPeerMessage("s1", envelope)).resolves.toEqual({ accepted: true });
    // 同一 messageId 在 mock agent 里幂等去重。
    await expect(on.deliverPeerMessage("s1", envelope)).resolves.toEqual({ accepted: false, reason: "duplicate" });

    const disabled = createClient({ ACP_MOCK_PEER_DELIVERY: "disabled" });
    await disabled.connect();
    await expect(disabled.deliverPeerMessage("s1", envelope)).resolves.toEqual({
      accepted: false,
      reason: "disabled",
    });
  });

  it("-32601 MethodNotFound 降级为 {accepted:false,reason:unsupported}，不抛错", async () => {
    const client = createClient({ ACP_MOCK_PEER_DELIVERY: "off" });
    await client.connect();
    await expect(client.deliverPeerMessage("s1", envelope)).resolves.toEqual({
      accepted: false,
      reason: "unsupported",
    });
  });

  it("非 MethodNotFound 错误照常抛出，交给宿主保留信箱", async () => {
    const client = createClient({ ACP_MOCK_PEER_DELIVERY: "on" });
    await client.connect();
    Object.defineProperty(client, "peer", {
      configurable: true,
      value: { rejectAll: () => {}, request: async () => { throw new Error("wire gone"); } },
    });
    await expect(client.deliverPeerMessage("s1", envelope)).rejects.toThrow("wire gone");
  });
});
