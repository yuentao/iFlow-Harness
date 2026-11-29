import { createServer, type Server, type ServerResponse } from "node:http";
import type { AddressInfo } from "node:net";
import path from "node:path";
import os from "node:os";
import { mkdtemp, rm } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { afterEach, describe, expect, it } from "vitest";
import { ChatPanel, type PanelServices } from "../src/panel/panel.js";
import type * as vscode from "vscode";

const here = path.dirname(fileURLToPath(import.meta.url));
const openServers: Server[] = [];

afterEach(async () => {
  const servers = openServers.splice(0);
  await Promise.all(
    servers.map(
      (server) =>
        new Promise<void>((resolve) => {
          server.closeAllConnections?.();
          server.close(() => resolve());
        }),
    ),
  );
});

/**
 * End-to-end at the panel leaf: a REAL local gateway (no module mock) receives
 * the request body produced by `ChatPanel.completeInternalPrompt` through the
 * shared factory. Every internal pure-text task funnels through this leaf.
 */
async function fakeGateway() {
  const bodies: Array<Record<string, unknown>> = [];
  const server = createServer((req, res) => {
    let raw = "";
    req.setEncoding("utf8");
    req.on("data", (chunk: string) => {
      raw += chunk;
    });
    req.on("end", () => {
      bodies.push(JSON.parse(raw) as Record<string, unknown>);
      const res2: ServerResponse = res;
      res2.writeHead(200, { "content-type": "text/event-stream" });
      res2.write(`data: ${JSON.stringify({ choices: [{ delta: { content: "OK" } }] })}\n\n`);
      res2.write("data: [DONE]\n\n");
      res2.end();
    });
  });
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  openServers.push(server);
  const address = server.address() as AddressInfo;
  return {
    bodies,
    endpoint: {
      baseUrl: `http://127.0.0.1:${address.port}/v1`,
      apiKey: "test-key",
      modelName: "test-model",
    },
  };
}

function makeContext(storageDir: string, creds: unknown): vscode.ExtensionContext {
  const store = new Map<string, unknown>();
  const state = {
    get: <T>(key: string, defaultValue?: T): T => (store.has(key) ? store.get(key) : defaultValue) as T,
    update: (key: string, value: unknown) => {
      store.set(key, value);
      return Promise.resolve();
    },
    keys: () => [...store.keys()],
    delete: (key: string) => {
      store.delete(key);
      return Promise.resolve();
    },
  };
  return {
    subscriptions: [],
    secrets: {
      get: (key: string) =>
        Promise.resolve(key === "iflow.openai-compatible" ? JSON.stringify(creds) : undefined),
      store: () => Promise.resolve(),
      delete: () => Promise.resolve(),
    },
    workspaceState: state,
    globalState: state,
    extensionUri: { fsPath: here },
    extensionPath: here,
    extensionMode: 3,
    logPath: here,
    storageUri: { fsPath: storageDir },
    globalStorageUri: { fsPath: storageDir },
    storagePath: storageDir,
    globalStoragePath: storageDir,
    asAbsolutePath: (p: string) => path.join(here, p),
  } as unknown as vscode.ExtensionContext;
}

function makeWatchers(): NonNullable<PanelServices["watchers"]> {
  const noop = () => ({ dispose: () => {} });
  return [
    { dispose: () => {}, onDidCreate: noop, onDidChange: noop, onDidDelete: noop },
    { dispose: () => {}, onDidCreate: noop, onDidChange: noop, onDidDelete: noop },
  ];
}

describe("panel internal prompt against a real fake gateway", () => {
  let storageDir: string;
  let panel: ChatPanel | undefined;

  afterEach(async () => {
    if (panel) await panel.dispose();
    panel = undefined;
    await rm(storageDir, { recursive: true, force: true, maxRetries: 5, retryDelay: 50 });
  });

  it("sends thinking.type=disabled on the wire and still returns the body", async () => {
    const gw = await fakeGateway();
    storageDir = await mkdtemp(path.join(os.tmpdir(), "iflow-panel-fake-gw-"));
    panel = new ChatPanel(makeContext(storageDir, gw.endpoint), {
      workspaceRoot: here,
      watchers: makeWatchers(),
    });
    const internals = panel as unknown as { runInternalPrompt: (text: string) => Promise<string | null> };
    expect(await internals.runInternalPrompt("rewrite this")).toBe("OK");
    expect(gw.bodies).toHaveLength(1);
    expect(gw.bodies[0]).toEqual({
      model: "test-model",
      messages: [{ role: "user", content: "rewrite this" }],
      stream: true,
      thinking: { type: "disabled" },
    });
  });
});
