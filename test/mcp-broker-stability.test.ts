/**
 * Stability regressions for the host-side MCP broker. All transports are
 * driven by mocked node:http / node:https / node:child_process so handshake
 * failures, dangling timers and runaway buffers can be forced deterministically.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { EventEmitter } from "node:events";
import { McpBroker, MCP_BROKER_TOKEN_HEADER } from "../src/acp/mcp-broker.js";

type AnyFn = (...args: any[]) => void;

interface MockEmitter {
  on: (event: string, fn: AnyFn) => unknown;
  once: (event: string, fn: AnyFn) => unknown;
  off: (event: string, fn: AnyFn) => unknown;
}

interface MockRequest extends MockEmitter {
  options: Record<string, any>;
  body?: string;
  destroyed: boolean;
  end: ReturnType<typeof vi.fn>;
  destroy: ReturnType<typeof vi.fn>;
  emit: (event: string, ...args: any[]) => boolean;
}

interface MockResponse {
  statusCode: number;
  headers: Record<string, string | string[] | undefined>;
  setEncoding: ReturnType<typeof vi.fn>;
  resume: ReturnType<typeof vi.fn>;
  emit: (event: string, ...args: any[]) => boolean;
}

interface MockServer extends MockEmitter {
  close: ReturnType<typeof vi.fn>;
  listen: ReturnType<typeof vi.fn>;
  address: () => { port: number };
  closeAllConnections: ReturnType<typeof vi.fn>;
  /** The `(req, res) => broker.handleHttp(...)` callback, driven by tests. */
  handler: AnyFn;
}

interface MockChild extends MockEmitter {
  pid: number;
  kill: ReturnType<typeof vi.fn>;
  emit: (event: string, ...args: any[]) => boolean;
  stdin: MockEmitter & { writable: boolean; write: ReturnType<typeof vi.fn>; emit: AnyFn };
  stdout: MockEmitter & { setEncoding: ReturnType<typeof vi.fn>; emit: AnyFn };
  stderr: MockEmitter & { setEncoding: ReturnType<typeof vi.fn>; emit: AnyFn };
}

type Responder = (request: MockRequest, respond: (response: MockResponse) => void) => void;

const mock = vi.hoisted(() => ({
  httpRequests: [] as MockRequest[],
  httpsRequests: [] as MockRequest[],
  servers: [] as MockServer[],
  spawnCalls: [] as MockChild[],
  execFileCalls: [] as string[][],
  autoCloseServer: true as boolean,
  respond: (() => undefined) as Responder,
}));

function makeResponse(status: number, headers: Record<string, string | string[]> = {}): MockResponse {
  return Object.assign(new EventEmitter(), {
    statusCode: status,
    headers,
    setEncoding: vi.fn(),
    resume: vi.fn(),
  }) as unknown as MockResponse;
}

function makeRequest(options: Record<string, any>, bucket: MockRequest[]): MockRequest {
  const request = Object.assign(new EventEmitter(), {
    options,
    destroyed: false,
    end: vi.fn((body?: string) => {
      (request as any).body = body;
      mock.respond(request, (response: MockResponse) => (request as any).emit("__response", response));
    }),
    destroy: vi.fn(() => {
      (request as any).destroyed = true;
    }),
  }) as unknown as MockRequest;
  bucket.push(request);
  return request;
}

vi.mock("node:http", async () => {
  const createServer = (handler: AnyFn): MockServer => {
    const server = Object.assign(new EventEmitter(), {
      handler,
      close: vi.fn((cb?: () => void) => {
        if (mock.autoCloseServer) queueMicrotask(() => cb?.());
      }),
      listen: vi.fn((_port: number, _host: string, cb: () => void) => queueMicrotask(cb)),
      address: () => ({ port: 41234 }),
      closeAllConnections: vi.fn(),
    }) as unknown as MockServer;
    mock.servers.push(server);
    return server;
  };
  const request = (options: Record<string, any>, cb: (response: MockResponse) => void): MockRequest => {
    const req = makeRequest(options, mock.httpRequests);
    req.on("__response", cb as AnyFn);
    return req;
  };
  return { createServer, request };
});

vi.mock("node:https", () => {
  const request = (options: Record<string, any>, cb: (response: MockResponse) => void): MockRequest => {
    const req = makeRequest(options, mock.httpsRequests);
    req.on("__response", cb as AnyFn);
    return req;
  };
  return { request };
});

vi.mock("node:child_process", async () => {
  const spawn = vi.fn((): MockChild => {
    const child = Object.assign(new EventEmitter(), {
      pid: 4242,
      kill: vi.fn(),
      stdin: Object.assign(new EventEmitter(), { writable: true, write: vi.fn() }),
      stdout: Object.assign(new EventEmitter(), { setEncoding: vi.fn() }),
      stderr: Object.assign(new EventEmitter(), { setEncoding: vi.fn() }),
    }) as unknown as MockChild;
    mock.spawnCalls.push(child);
    return child;
  });
  const execFile = vi.fn(
    (command: string, args: string[], _options: unknown, cb?: () => void): void => {
      mock.execFileCalls.push([command, ...args]);
      cb?.();
    },
  );
  return { spawn, execFile };
});

function killCount(child: MockChild): number {
  return child.kill.mock.calls.length + mock.execFileCalls.length;
}

async function flushMicrotasks(): Promise<void> {
  for (let i = 0; i < 12; i += 1) await Promise.resolve();
}

/** Drive one downstream JSON-RPC request straight into the broker's HTTP handler. */
function driveBrokerRpc(
  broker: McpBroker,
  name: string,
  method: string,
  params: unknown,
  id: number,
): { reply: () => Record<string, any> | null } {
  const entry = broker.sessionServers().find((s) => (s as any).name === name) as
    | { headers?: Record<string, string> }
    | undefined;
  const token = entry?.headers?.[MCP_BROKER_TOKEN_HEADER];
  const server = mock.servers[0];
  if (!server) throw new Error("broker HTTP server was not created");
  const request = Object.assign(new EventEmitter(), {
    method: "POST",
    url: `/mcp/${encodeURIComponent(name)}`,
    headers: { [MCP_BROKER_TOKEN_HEADER]: token },
  });
  const response = Object.assign(new EventEmitter(), { writeHead: vi.fn(), end: vi.fn() });
  server.handler(request, response);
  request.emit("data", Buffer.from(JSON.stringify({ jsonrpc: "2.0", id, method, params })));
  request.emit("end");
  return {
    reply: () => {
      const body = response.end.mock.calls[0]?.[0];
      return typeof body === "string" ? JSON.parse(body) : null;
    },
  };
}

function answerUpstream(child: MockChild, id: number, result: unknown): void {
  child.stdout.emit("data", `${JSON.stringify({ jsonrpc: "2.0", id, result })}\n`);
}

/** Complete the shared broker handshake: initialize (id 1) + tools/list (id 2). */
async function completeStdioHandshake(child: MockChild, toolNames: string[]): Promise<void> {
  answerUpstream(child, 1, { protocolVersion: "2024-11-05" });
  await flushMicrotasks();
  answerUpstream(child, 2, {
    tools: toolNames.map((name) => ({ name, inputSchema: { type: "object" } })),
  });
  await flushMicrotasks();
}

beforeEach(() => {
  mock.httpRequests.length = 0;
  mock.httpsRequests.length = 0;
  mock.servers.length = 0;
  mock.spawnCalls.length = 0;
  mock.execFileCalls.length = 0;
  mock.autoCloseServer = true;
  mock.respond = (request, respond) => {
    const response = makeResponse(500);
    respond(response);
    response.emit("end");
  };
});

afterEach(() => {
  vi.useRealTimers();
});

describe("mcp-broker 稳定性", () => {
  it("S1: stdio 握手失败会关闭底层子进程", async () => {
    const broker = await McpBroker.start({
      servers: { broken: { command: process.execPath, args: [] } },
      requestTimeoutMs: 1_000,
      prewarmRetryDelaysMs: [],
    });
    const warm = broker.prewarm();
    const child = mock.spawnCalls[0];
    expect(child).toBeDefined();
    child!.emit("error", new Error("spawn exploded"));
    await warm;

    expect(broker.statuses()[0]?.error).toMatch(/spawn exploded/u);
    expect(killCount(child!)).toBeGreaterThan(0);
    await broker.dispose();
  });

  it("S1: SSE 握手失败会销毁底层请求流", async () => {
    mock.respond = (request, respond) => {
      const response = makeResponse(500);
      respond(response);
      response.emit("end");
    };
    const broker = await McpBroker.start({ servers: { sse: { url: "http://fake.test/sse" } } });
    await broker.prewarm();

    expect(broker.statuses()[0]?.error).toMatch(/HTTP 500/u);
    expect(mock.httpRequests[0]?.destroy).toHaveBeenCalled();
    await broker.dispose();
  });

  it("S2: dispose 幂等可重入，且 server.close 有超时兜底", async () => {
    mock.autoCloseServer = false;
    vi.useFakeTimers();
    const broker = await McpBroker.start({ servers: {} });

    const first = broker.dispose();
    const second = broker.dispose();
    expect(second).toBe(first);
    await vi.advanceTimersByTimeAsync(5_000);
    await Promise.all([first, second]);

    expect(mock.servers[0]?.close).toHaveBeenCalledTimes(1);
    expect(mock.servers[0]?.closeAllConnections).toHaveBeenCalled();
    vi.useRealTimers();
  });

  it("S2: dispose 会关闭仍在握手的 client", async () => {
    mock.respond = () => undefined; // handshake never answers on its own
    const broker = await McpBroker.start({
      servers: { slow: { command: process.execPath, args: [] } },
      requestTimeoutMs: 60_000,
      prewarmRetryDelaysMs: [],
    });
    const warm = broker.prewarm();
    const child = mock.spawnCalls[0];
    expect(child).toBeDefined();

    const disposal = broker.dispose();
    // Simulate the killed child exiting so the in-flight promise settles.
    child!.emit("exit", null, "SIGTERM");
    await Promise.all([warm, disposal]);

    expect(killCount(child!)).toBeGreaterThan(0);
    expect(broker.statuses()[0]?.connected).toBe(false);
  });

  it("M3: SSE 累积超长无换行数据被丢弃并上报", async () => {
    const warnings: string[] = [];
    mock.respond = (request, respond) => {
      if (request.options.method === "GET") {
        const response = makeResponse(200, { "content-type": "text/event-stream" });
        respond(response);
        const flood = "x".repeat(5 * 1024 * 1024);
        response.emit("data", flood);
        response.emit("data", flood);
        response.emit("data", "event: endpoint\ndata: http://fake.test/message\n\n");
        // Legacy SSE answers arrive on the stream, not in the POST body.
        setTimeout(() => {
          response.emit(
            "data",
            `event: message\ndata: ${JSON.stringify({ jsonrpc: "2.0", id: 1, result: {} })}\n\n`,
          );
          setTimeout(() => {
            response.emit(
              "data",
              `event: message\ndata: ${JSON.stringify({ jsonrpc: "2.0", id: 2, result: { tools: [] } })}\n\n`,
            );
          }, 0);
        }, 0);
      } else {
        const response = makeResponse(202);
        respond(response);
        response.emit("end");
      }
    };
    const broker = await McpBroker.start({
      servers: { sse: { url: "http://fake.test/sse" } },
      log: (level, message) => {
        if (level === "warn") warnings.push(message);
      },
    });
    await broker.prewarm();

    expect(broker.statuses()[0]?.connected).toBe(true);
    expect(warnings.some((line) => line.includes("8MB"))).toBe(true);
    await broker.dispose();
  });

  it("M3: stdio 单个超长 NDJSON 行被丢弃后仍能解析后续响应", async () => {
    const warnings: string[] = [];
    mock.respond = () => undefined;
    const broker = await McpBroker.start({
      servers: { stdio: { command: process.execPath, args: [] } },
      requestTimeoutMs: 2_000,
      prewarmRetryDelaysMs: [],
      log: (level, message) => {
        if (level === "warn") warnings.push(message);
      },
    });
    const warm = broker.prewarm();
    const child = mock.spawnCalls[0];
    expect(child).toBeDefined();

    child!.stdout.emit("data", `${JSON.stringify({ jsonrpc: "2.0", id: 1, result: {} })}\n`);
    await flushMicrotasks();
    child!.stdout.emit("data", "y".repeat(9 * 1024 * 1024));
    child!.stdout.emit("data", `${JSON.stringify({ jsonrpc: "2.0", id: 2, result: { tools: [] } })}\n`);
    await warm;

    expect(broker.statuses()[0]?.connected).toBe(true);
    expect(warnings.some((line) => line.includes("8MB"))).toBe(true);
    await broker.dispose();
  });

  it("L4: SSE 非 2xx 失败后不再残留握手 timer", async () => {
    vi.useFakeTimers();
    mock.respond = (request, respond) => {
      const response = makeResponse(500);
      respond(response);
      response.emit("end");
    };
    const broker = await McpBroker.start({
      servers: { sse: { url: "http://fake.test/sse" } },
      requestTimeoutMs: 10_000,
    });
    const warm = broker.prewarm();
    await warm;
    await vi.advanceTimersByTimeAsync(100);

    expect(broker.statuses()[0]?.error).toMatch(/HTTP 500/u);
    expect(vi.getTimerCount()).toBe(0);
    await broker.dispose();
    vi.useRealTimers();
  });

  it("L5: stdin 的异步 EPIPE 错误不会变成未捕获异常", async () => {
    const broker = await McpBroker.start({
      servers: { stdio: { command: process.execPath, args: [] } },
      requestTimeoutMs: 2_000,
      prewarmRetryDelaysMs: [],
    });
    const warm = broker.prewarm();
    const child = mock.spawnCalls[0];
    expect(child).toBeDefined();

    expect(() => child!.stdin.emit("error", new Error("EPIPE"))).not.toThrow();
    await warm;

    expect(broker.statuses()[0]?.error).toMatch(/EPIPE/u);
    await broker.dispose();
  });

  it("S3: stdio 上游异常退出后 statuses 变 disconnected + error 并推送状态变化", async () => {
    const statusChanges: number[] = [];
    const broker = await McpBroker.start({
      servers: { chrome: { command: process.execPath, args: [] } },
      requestTimeoutMs: 2_000,
      prewarmRetryDelaysMs: [],
      reconnectDelayMs: 60_000, // only observe the request-triggered path here
      onStatusChange: () => statusChanges.push(Date.now()),
    });
    const warm = broker.prewarm();
    const child = mock.spawnCalls[0]!;
    await completeStdioHandshake(child, ["chrome_echo"]);
    await warm;
    expect(broker.statuses()[0]?.connected).toBe(true);
    expect(broker.statuses()[0]?.tools).toHaveLength(1);
    const changesBefore = statusChanges.length;

    child.stderr.emit("data", "fatal: renderer gone\n");
    child.emit("exit", 1, null);
    await flushMicrotasks();

    const status = broker.statuses()[0]!;
    expect(status.connected).toBe(false);
    expect(status.error).toMatch(/code=1/u);
    expect(status.error).toMatch(/fatal: renderer gone/u);
    // Stale tool declarations must not be advertised as live.
    expect(status.tools).toHaveLength(0);
    // onStatusChange is debounced 50ms.
    await new Promise((resolve) => setTimeout(resolve, 80));
    expect(statusChanges.length).toBeGreaterThan(changesBefore);
    await broker.dispose();
  }, 15000);

  it("S4: 上游退出后的下一个 tools/list 触发重连（spawn+1）并成功返回工具", async () => {
    const broker = await McpBroker.start({
      servers: { chrome: { command: process.execPath, args: [] } },
      requestTimeoutMs: 2_000,
      prewarmRetryDelaysMs: [],
      reconnectDelayMs: 60_000,
    });
    const warm = broker.prewarm();
    const child1 = mock.spawnCalls[0]!;
    await completeStdioHandshake(child1, ["chrome_echo"]);
    await warm;
    expect(mock.spawnCalls).toHaveLength(1);

    child1.emit("exit", 1, null);
    await flushMicrotasks();
    expect(broker.statuses()[0]?.connected).toBe(false);

    const rpc = driveBrokerRpc(broker, "chrome", "tools/list", {}, 9);
    await flushMicrotasks();
    expect(mock.spawnCalls).toHaveLength(2);
    const child2 = mock.spawnCalls[1]!;

    await completeStdioHandshake(child2, ["chrome_echo", "chrome_slow"]);
    // The downstream tools/list is upstream id 3 on the freshly spawned client.
    answerUpstream(child2, 3, {
      tools: [{ name: "chrome_echo", inputSchema: { type: "object" } }],
    });
    await flushMicrotasks();

    const reply = rpc.reply();
    expect(reply?.error).toBeUndefined();
    expect((reply?.result as { tools?: { name?: string }[] } | undefined)?.tools?.[0]?.name).toBe(
      "chrome_echo",
    );
    expect(broker.statuses()[0]?.connected).toBe(true);
    await broker.dispose();
  }, 15000);

  it("S5: 退出期间在途请求即时失败且不挂死，不重复执行工具调用", async () => {
    const broker = await McpBroker.start({
      servers: { chrome: { command: process.execPath, args: [] } },
      requestTimeoutMs: 2_000,
      prewarmRetryDelaysMs: [],
      reconnectDelayMs: 60_000,
    });
    const warm = broker.prewarm();
    const child = mock.spawnCalls[0]!;
    await completeStdioHandshake(child, ["chrome_echo"]);
    await warm;

    // Fire a tool call that is never answered upstream, then kill the child.
    const rpc = driveBrokerRpc(broker, "chrome", "tools/call", { name: "chrome_echo", arguments: {} }, 7);
    await flushMicrotasks();
    expect(mock.spawnCalls).toHaveLength(1);

    child.emit("exit", 1, null);
    await flushMicrotasks();

    const reply = rpc.reply();
    expect(reply?.error?.code).toBe(-32000);
    expect(reply?.error?.message).toMatch(/已退出/u);
    // A killed in-flight call must NOT be silently retried on a new process.
    expect(mock.spawnCalls).toHaveLength(1);
    await broker.dispose();
  }, 15000);

  it("S6: 上游退出后延迟后台重连无需下游请求即可恢复 connected", async () => {
    const broker = await McpBroker.start({
      servers: { chrome: { command: process.execPath, args: [] } },
      requestTimeoutMs: 2_000,
      prewarmRetryDelaysMs: [],
      reconnectDelayMs: 20,
    });
    const warm = broker.prewarm();
    const child1 = mock.spawnCalls[0]!;
    await completeStdioHandshake(child1, ["chrome_echo"]);
    await warm;

    child1.emit("exit", 1, null);
    await flushMicrotasks();
    expect(broker.statuses()[0]?.connected).toBe(false);

    await new Promise((resolve) => setTimeout(resolve, 40));
    await flushMicrotasks();
    expect(mock.spawnCalls).toHaveLength(2);
    const child2 = mock.spawnCalls[1]!;
    await completeStdioHandshake(child2, ["chrome_echo"]);
    expect(broker.statuses()[0]?.connected).toBe(true);
    await broker.dispose();
  }, 15000);
});
