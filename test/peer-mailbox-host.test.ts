/**
 * 宿主接线单测：同伴信箱 MCP server 只注入子会话，主会话不注入；dispose 释放端口。
 */
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { SuperAgentHost } from "../src/panel/super-agent-host.js";
import {
  PEER_SEND_MCP_SERVER_NAME,
  PEER_SEND_MCP_TOKEN_HEADER,
  peerMailboxDir,
} from "../src/panel/peer-mailbox.js";

const dirs: string[] = [];
afterEach(async () => {
  while (dirs.length > 0) {
    const dir = dirs.shift();
    if (dir) await rm(dir, { recursive: true, force: true });
  }
});

async function buildHost() {
  const base = await mkdtemp(path.join(tmpdir(), "peer-host-"));
  dirs.push(base);
  const context = {
    storageUri: { fsPath: base },
    globalStorageUri: { fsPath: base },
  } as never;
  // 主会话路径：panel 的 webSearchMcpServers() —— 不含同伴信箱。
  const webSearchServers = [
    {
      name: "iflow-web-search",
      type: "streamable-http" as const,
      url: "http://127.0.0.1:1/mcp",
      headers: { [PEER_SEND_MCP_TOKEN_HEADER]: "not-peer" },
    },
  ];
  const deps = {
    log: { info: () => {}, warn: () => {}, error: () => {} },
    getContext: () => context,
    getServices: () => ({ workspaceRoot: base }),
    getStore: () => ({
      getState: () => ({}),
      setSuperSessions: () => {},
      setSuperWaiting: () => {},
      sendToast: () => 1,
    }),
    isDisposed: () => false,
    getEditorPanel: () => undefined,
    isHistorySyncBusy: () => false,
    getQqHost: () => ({
      qqFinalRescueOwnerPending: () => false,
      qqFinalRescueText: new Map(),
      qqReportFallbackText: new Map(),
    }),
    getQqFinalRescueText: () => new Map(),
    announceCue: () => {},
    appendQqArchiveEvent: () => Promise.resolve(),
    captureQqReportTurnText: () => "",
    currentMainSessionId: () => "main-1",
    contextReportFile: () => "",
    getSuperAgent: () => null,
    refreshSuperWaitHeartbeat: () => {},
    deliverQqMainIntermediateText: () => {},
    forwardQqMainTaskChildQuestion: () => {},
    forwardQqTaskQuestion: () => {},
    materializeSystemPrompt: () => Promise.resolve(null),
    materializePromptFile: () => Promise.resolve(null),
    mcpProjectCwd: () => base,
    webSearchMcpServers: () => webSearchServers,
    notifyOs: () => true,
    postToWebview: () => {},
    qqFinalRescueDue: () => false,
    qqFinalRescueOwnerPending: () => false,
    readMcpScopes: () => ({ global: {} }),
    refreshMcpStatusFromBroker: () => {},
    resolveEntry: () => path.join(base, "entry.js"),
    resolveWorkspaceHandshakeCreds: () => Promise.resolve(null),
    chunkText: (c: unknown) => (typeof c === "string" ? c : ""),
    sendPrompt: () => Promise.resolve(true),
  };
  const host = new SuperAgentHost(deps as never);
  return { host, base, deps, webSearchServers };
}

describe("peer-mailbox host wiring", () => {
  it("injects the server into child mcpServers but never into the main-session path", async () => {
    const { host, base, deps } = await buildHost();
    const server = await host.ensurePeerMailboxMcpServer();
    expect(server).not.toBeNull();
    // 子会话路径：注入同伴信箱（共享占位配置）。
    const childConfigs = host.peerMailboxMcpServers();
    expect(childConfigs).toHaveLength(1);
    expect(childConfigs[0]?.name).toBe(PEER_SEND_MCP_SERVER_NAME);
    expect(childConfigs[0]?.headers?.[PEER_SEND_MCP_TOKEN_HEADER]).toBeTruthy();
    // 主会话路径（panel 的 webSearchMcpServers）不含同伴信箱。
    const mainConfigs = deps.webSearchMcpServers() as { name?: string }[];
    expect(mainConfigs.some((c) => c.name === PEER_SEND_MCP_SERVER_NAME)).toBe(false);
    // 信箱写在扩展存储专用目录。
    expect(peerMailboxDir(base)).toContain("peer-mailbox");
    await server?.stop();
  });

  it("child manager receives peer mailbox in its session/new server list", async () => {
    const { host } = await buildHost();
    await host.ensurePeerMailboxMcpServer();
    const manager = host.getSuperAgent();
    expect(manager).not.toBeNull();
    // 管理器在 spawn 时会读取 childMcpServers()；此处直接断言其注入列表。
    const childServers = (manager as unknown as {
      deps: { childMcpServers: () => { name?: string }[] };
    }).deps.childMcpServers();
    expect(childServers.some((s) => s.name === PEER_SEND_MCP_SERVER_NAME)).toBe(true);
    await manager?.dispose();
  });

  it("disposePeerMailboxMcpServer clears the child config and releases the port", async () => {
    const { host } = await buildHost();
    const server = await host.ensurePeerMailboxMcpServer();
    const url = server?.url ?? "";
    expect(host.peerMailboxMcpServers()).toHaveLength(1);
    host.disposePeerMailboxMcpServer();
    expect(host.peerMailboxMcpServers()).toHaveLength(0);
    await expect(fetch(url, { method: "POST" })).rejects.toThrow();
  });
});
