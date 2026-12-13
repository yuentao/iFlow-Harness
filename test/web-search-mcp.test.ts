/**
 * Unit tests for the host-internal loopback MCP server (`web-search-mcp.ts`).
 * All search/fetch calls are injected mocks — no real network requests are
 * made, except the loopback HTTP calls to the local JSON-RPC endpoint itself.
 */
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  WEB_SEARCH_MCP_TOKEN_HEADER,
  startWebSearchMcpServer,
  toMcpServerConfig,
  type WebSearchMcpServer,
} from "../src/acp/web-search-mcp.js";
import type { WebSearchHit } from "../src/acp/web-search.js";

interface RpcResult {
  status: number;
  json: Record<string, unknown> | null;
}

const cleanups: Array<() => Promise<void> | void> = [];

afterEach(async () => {
  while (cleanups.length > 0) {
    const cleanup = cleanups.shift();
    try {
      await cleanup?.();
    } catch {
      // a test may have already stopped the server; stop() is idempotent
    }
  }
});

async function startServer(
  overrides: Partial<Parameters<typeof startWebSearchMcpServer>[0]> = {},
): Promise<WebSearchMcpServer> {
  const server = await startWebSearchMcpServer(overrides);
  cleanups.push(() => server.stop());
  return server;
}

async function postRpc(
  server: WebSearchMcpServer,
  body: unknown,
  token: string = server.token,
  headers: Record<string, string> = {},
): Promise<RpcResult> {
  const response = await fetch(server.url, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      [WEB_SEARCH_MCP_TOKEN_HEADER]: token,
      ...headers,
    },
    body: JSON.stringify(body),
  });
  const text = await response.text();
  let json: Record<string, unknown> | null = null;
  if (text) {
    try {
      json = JSON.parse(text) as Record<string, unknown>;
    } catch {
      // 401/400/405 paths return plain text — leave json null.
    }
  }
  return { status: response.status, json };
}

const HITS: WebSearchHit[] = [
  { title: "Model Docs", url: "https://example.com/docs", snippet: "Context window details" },
  { title: "Pricing", url: "https://example.com/pricing", snippet: "Price per million tokens" },
];

describe("web-search loopback MCP server", () => {
  it("initialize echoes protocolVersion and advertises tools capability", async () => {
    const server = await startServer();
    const { status, json } = await postRpc(server, {
      jsonrpc: "2.0",
      id: 1,
      method: "initialize",
      params: { protocolVersion: "2025-03-26", clientInfo: { name: "test", version: "1" } },
    });
    expect(status).toBe(200);
    expect(json?.result).toMatchObject({
      protocolVersion: "2025-03-26",
      capabilities: { tools: {} },
    });
    expect((json?.result as { serverInfo?: { name?: string } }).serverInfo?.name).toBeTruthy();
  });

  it("initialize uses a default protocolVersion when none is supplied", async () => {
    const server = await startServer();
    const { json } = await postRpc(server, { jsonrpc: "2.0", id: 1, method: "initialize" });
    expect((json?.result as { protocolVersion?: string }).protocolVersion).toBe("2025-06-18");
  });

  it("initialize falls back to the default version for an unsupported protocolVersion", async () => {
    const server = await startServer();
    const { json } = await postRpc(server, {
      jsonrpc: "2.0",
      id: 17,
      method: "initialize",
      params: { protocolVersion: "1999-01-01" },
    });
    expect((json?.result as { protocolVersion?: string }).protocolVersion).toBe("2025-06-18");
  });

  it("ping returns an empty result", async () => {
    const server = await startServer();
    const { status, json } = await postRpc(server, { jsonrpc: "2.0", id: 7, method: "ping" });
    expect(status).toBe(200);
    expect(json).toMatchObject({ jsonrpc: "2.0", id: 7, result: {} });
  });

  it("notifications/initialized gets a 202 with no body", async () => {
    const server = await startServer();
    const { status, json } = await postRpc(server, {
      jsonrpc: "2.0",
      method: "notifications/initialized",
    });
    expect(status).toBe(202);
    expect(json).toBeNull();
  });

  it("tools/list exposes both tools with correct schemas", async () => {
    const server = await startServer();
    const { status, json } = await postRpc(server, { jsonrpc: "2.0", id: 2, method: "tools/list" });
    expect(status).toBe(200);
    const tools = (json?.result as { tools?: Array<Record<string, unknown>> }).tools ?? [];
    expect(tools.map((tool) => tool.name)).toEqual(["web_search", "web_fetch"]);

    const search = tools[0]!;
    expect(String(search.description)).toMatch(/search/i);
    const searchSchema = search.inputSchema as {
      type: string;
      required: string[];
      properties: Record<string, Record<string, unknown>>;
    };
    expect(searchSchema.type).toBe("object");
    expect(searchSchema.required).toEqual(["query"]);
    expect(searchSchema.properties.query!.type).toBe("string");
    expect(searchSchema.properties.limit).toMatchObject({ type: "number", minimum: 1, maximum: 10, default: 6 });

    const fetch = tools[1]!;
    expect(String(fetch.description)).toMatch(/fetch/i);
    const fetchSchema = fetch.inputSchema as {
      type: string;
      required: string[];
      properties: Record<string, Record<string, unknown>>;
    };
    expect(fetchSchema.required).toEqual(["url"]);
    expect(fetchSchema.properties.url!.type).toBe("string");
    expect(fetchSchema.properties.maxChars).toMatchObject({ type: "number", minimum: 1000, maximum: 50000 });
  });

  it("tools/call web_search returns a numbered list and passes limit", async () => {
    const search = vi.fn(async () => HITS);
    const server = await startServer({ search });
    const { status, json } = await postRpc(server, {
      jsonrpc: "2.0",
      id: 3,
      method: "tools/call",
      params: { name: "web_search", arguments: { query: "model context", limit: 4 } },
    });
    expect(status).toBe(200);
    expect(search).toHaveBeenCalledWith("model context", { limit: 4 });
    const result = json?.result as { content?: Array<{ type: string; text: string }> };
    const text = result.content?.[0]?.text ?? "";
    expect(result.content?.[0]?.type).toBe("text");
    expect(text).toContain("1. Model Docs");
    expect(text).toContain("https://example.com/docs");
    expect(text).toContain("Price per million tokens");
  });

  it("tools/call web_search applies the default limit of 6", async () => {
    const search = vi.fn(async () => [] as WebSearchHit[]);
    const server = await startServer({ search });
    await postRpc(server, {
      jsonrpc: "2.0",
      id: 4,
      method: "tools/call",
      params: { name: "web_search", arguments: { query: "hello" } },
    });
    expect(search).toHaveBeenCalledWith("hello", { limit: 6 });
  });

  it("tools/call web_search with no results returns a clear message, not an error", async () => {
    const server = await startServer({ search: async () => [] });
    const { json } = await postRpc(server, {
      jsonrpc: "2.0",
      id: 5,
      method: "tools/call",
      params: { name: "web_search", arguments: { query: "nothing" } },
    });
    expect(json?.error).toBeUndefined();
    const result = json?.result as { content?: Array<{ text: string }>; isError?: boolean };
    expect(result.isError).toBeUndefined();
    expect(result.content?.[0]?.text).toMatch(/no web results/i);
  });

  it("tools/call web_fetch returns extracted text and passes maxChars", async () => {
    const fetch = vi.fn(async () => "  pricing table content  ");
    const server = await startServer({ fetch });
    const { status, json } = await postRpc(server, {
      jsonrpc: "2.0",
      id: 6,
      method: "tools/call",
      params: { name: "web_fetch", arguments: { url: "https://example.com/pricing", maxChars: 2000 } },
    });
    expect(status).toBe(200);
    expect(fetch).toHaveBeenCalledWith("https://example.com/pricing", { maxChars: 2000 });
    const result = json?.result as { content?: Array<{ text: string }> };
    expect(result.content?.[0]?.text).toBe("  pricing table content  ");
  });

  it("tools/call web_fetch applies the default maxChars of 8000", async () => {
    const fetch = vi.fn(async () => "text");
    const server = await startServer({ fetch });
    await postRpc(server, {
      jsonrpc: "2.0",
      id: 8,
      method: "tools/call",
      params: { name: "web_fetch", arguments: { url: "https://example.com" } },
    });
    expect(fetch).toHaveBeenCalledWith("https://example.com", { maxChars: 8000 });
  });

  it("tools/call web_fetch turns an injected exception into a readable tool error", async () => {
    const server = await startServer({ fetch: async () => { throw new Error("SSRF: private address refused"); } });
    const { json } = await postRpc(server, {
      jsonrpc: "2.0",
      id: 9,
      method: "tools/call",
      params: { name: "web_fetch", arguments: { url: "http://127.0.0.1/admin" } },
    });
    expect(json?.error).toBeUndefined();
    const result = json?.result as { content?: Array<{ text: string }>; isError?: boolean };
    expect(result.isError).toBe(true);
    expect(result.content?.[0]?.text).toContain("SSRF: private address refused");
  });

  it("tools/call rejects out-of-range numeric params with -32602", async () => {
    const server = await startServer();
    const tooMany = await postRpc(server, {
      jsonrpc: "2.0",
      id: 10,
      method: "tools/call",
      params: { name: "web_search", arguments: { query: "x", limit: 99 } },
    });
    expect(tooMany.json?.error).toMatchObject({ code: -32602 });

    const tooSmall = await postRpc(server, {
      jsonrpc: "2.0",
      id: 11,
      method: "tools/call",
      params: { name: "web_fetch", arguments: { url: "https://example.com", maxChars: 100 } },
    });
    expect(tooSmall.json?.error).toMatchObject({ code: -32602 });
  });

  it("tools/call rejects a missing/empty required string with -32602", async () => {
    const server = await startServer();
    const missing = await postRpc(server, {
      jsonrpc: "2.0",
      id: 12,
      method: "tools/call",
      params: { name: "web_search", arguments: {} },
    });
    expect(missing.json?.error).toMatchObject({ code: -32602 });

    const empty = await postRpc(server, {
      jsonrpc: "2.0",
      id: 13,
      method: "tools/call",
      params: { name: "web_fetch", arguments: { url: "   " } },
    });
    expect(empty.json?.error).toMatchObject({ code: -32602 });
  });

  it("tools/call rejects an unknown tool with -32601", async () => {
    const server = await startServer();
    const { json } = await postRpc(server, {
      jsonrpc: "2.0",
      id: 14,
      method: "tools/call",
      params: { name: "delete_everything", arguments: {} },
    });
    expect(json?.error).toMatchObject({ code: -32601 });
    expect((json?.error as { message?: string }).message).toContain("Unknown tool");
  });

  it("rejects requests without the correct token (401) and non-POST (405)", async () => {
    const server = await startServer();
    const unauthorized = await postRpc(
      server,
      { jsonrpc: "2.0", id: 15, method: "tools/list" },
      "wrong-token",
    );
    expect(unauthorized.status).toBe(401);
    expect(unauthorized.json).toBeNull();

    const getResponse = await fetch(server.url, {
      method: "GET",
      headers: { [WEB_SEARCH_MCP_TOKEN_HEADER]: server.token },
    });
    expect(getResponse.status).toBe(405);
    await getResponse.text();
  });

  it("returns a standard JSON-RPC parse error for malformed JSON", async () => {
    const server = await startServer();
    const response = await fetch(server.url, {
      method: "POST",
      headers: { "content-type": "application/json", [WEB_SEARCH_MCP_TOKEN_HEADER]: server.token },
      body: "{not json",
    });
    expect(response.status).toBe(400);
    const json = (await response.json()) as Record<string, unknown>;
    expect(json.error).toMatchObject({ code: -32700 });
  });

  it("rejects an empty batch with -32600", async () => {
    const server = await startServer();
    const { status, json } = await postRpc(server, []);
    expect(status).toBe(400);
    expect(json?.error).toMatchObject({ code: -32600 });
  });

  it("returns a JSON-RPC error for an unknown method", async () => {
    const server = await startServer();
    const { json } = await postRpc(server, { jsonrpc: "2.0", id: 16, method: "does/not/exist" });
    expect(json?.error).toMatchObject({ code: -32601 });
  });

  it("toMcpServerConfig builds a streamable-http entry with the token header", async () => {
    const server = await startServer();
    const config = toMcpServerConfig(server);
    expect(config).toEqual({
      type: "streamable-http",
      url: server.url,
      headers: { [WEB_SEARCH_MCP_TOKEN_HEADER]: server.token },
    });
  });

  it("binds only to loopback, uses an opaque token, and stop() is idempotent", async () => {
    const server = await startServer();
    expect(server.url).toMatch(/^http:\/\/127\.0\.0\.1:\d+\/mcp$/);
    expect(server.token).toBeTruthy();
    expect(server.token).not.toContain("127.0.0.1");

    await server.stop();
    await expect(server.stop()).resolves.toBeUndefined();
    await expect(fetch(server.url, {
      method: "POST",
      headers: { [WEB_SEARCH_MCP_TOKEN_HEADER]: server.token, "content-type": "application/json" },
      body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "ping" }),
    })).rejects.toThrow();
  });

  it("generates a fresh token for each server instance", async () => {
    const first = await startServer();
    const second = await startServer();
    expect(first.token).not.toBe(second.token);
  });
});
