/**
 * Host-internal loopback MCP server exposing the already-optimized web
 * search kernel (`web-search.ts`) as two model-callable tools:
 * `web_search` and `web_fetch`.
 *
 * Why loopback HTTP instead of a stdio script: the extension is shipped as
 * a VSIX, where an extra stdio helper script would need to be bundled and
 * spawned as a child process (platform-specific node path, cwd, cleanup).
 * A single in-process HTTP endpoint bound to 127.0.0.1 with a random token
 * matches the existing McpBroker downstream gateway (POST JSON-RPC, token in
 * a header, 202 for notification-only batches) and needs no extra shipped files.
 *
 * Zero VSCode dependencies; transport is node:http only, so this module is
 * unit-testable with injected search/fetch functions (no real network).
 */

import { createServer, type IncomingMessage, type Server, type ServerResponse } from "node:http";
import type { Socket } from "node:net";
import { randomUUID } from "node:crypto";
import { JsonRpcErrorCode, errorMessage } from "./jsonrpc.js";
import { fetchPageText, searchWeb, type WebSearchHit } from "./web-search.js";
import type { McpServerRemote } from "./protocol.js";

/** Header used to carry the random token. Kept distinct from the broker's
 * own `x-iflow-mcp-broker` header so the two gateways cannot be confused. */
export const WEB_SEARCH_MCP_TOKEN_HEADER = "x-iflow-web-search-token";

/** Name used in `--allowed-mcp-server-names`, `session/new.mcpServers[]` and
 * the child allowlist. Exported so all wiring points share one name. */
export const WEB_SEARCH_MCP_SERVER_NAME = "iflow-web-search";
const SERVER_VERSION = "1.0.0";
const DEFAULT_PROTOCOL_VERSION = "2025-06-18";
/** Versions this server actually speaks; an unknown client version falls back to the default. */
const SUPPORTED_PROTOCOL_VERSIONS = new Set([
  DEFAULT_PROTOCOL_VERSION,
  "2025-03-26",
  "2025-03-05",
  "2024-11-05",
  "2024-10-07",
]);
/** Same ceiling as the broker's downstream gateway (8MB). */
const MAX_REQUEST_BODY_BYTES = 8 * 1024 * 1024;

export interface WebSearchToolDeps {
  search: (query: string, opts?: { limit?: number }) => Promise<WebSearchHit[]>;
  fetch: (url: string, opts?: { maxChars?: number }) => Promise<string>;
}

export interface WebSearchMcpOptions {
  /** Override the search implementation (tests). Defaults to `searchWeb`. */
  search?: WebSearchToolDeps["search"];
  /** Override the fetch implementation (tests). Defaults to `fetchPageText`. */
  fetch?: WebSearchToolDeps["fetch"];
  /** Fixed token (tests). Defaults to a fresh `randomUUID()`. */
  token?: string;
  /** Fixed port (tests). Defaults to 0 — the OS picks a free port. */
  port?: number;
}

export interface WebSearchMcpServer {
  /** Full URL to paste into `session/new.mcpServers[].url`. */
  readonly url: string;
  /** Secret sent in `WEB_SEARCH_MCP_TOKEN_HEADER`; never logged. */
  readonly token: string;
  /** Idempotent; releases the listening port. */
  readonly stop: () => Promise<void>;
}

/** Build the `session/new` mcpServers entry for this server. The injected
 * child CLI POSTs JSON-RPC to `url` with the token header on every request. */
export function toMcpServerConfig(server: Pick<WebSearchMcpServer, "url" | "token">): McpServerRemote {
  return {
    type: "streamable-http",
    url: server.url,
    headers: { [WEB_SEARCH_MCP_TOKEN_HEADER]: server.token },
  };
}

// --- tool declarations (model-facing; deliberately not localized) ---------

const SEARCH_TOOL = {
  name: "web_search",
  description:
    "Search the public web for current, external information. Use when the user asks about recent events, " +
    "latest releases, up-to-date documentation, pricing or anything beyond the model's training data. " +
    "Returns a numbered list of title/url/snippet. Results are short snippets only — call web_fetch on a " +
    "result URL to read the full page. Offline or blocked networks return a clear 'no results' message " +
    "rather than an error. Only public http(s) destinations are reachable; private/loopback addresses are refused.",
  inputSchema: {
    type: "object",
    properties: {
      query: {
        type: "string",
        description: "The search query. Be specific; include product/model names when looking for docs or pricing.",
      },
      limit: {
        type: "number",
        description: "Maximum number of results to return (1-10, default 6).",
        minimum: 1,
        maximum: 10,
        default: 6,
      },
    },
    required: ["query"],
  },
} as const;

const FETCH_TOOL = {
  name: "web_fetch",
  description:
    "Fetch a public http(s) URL and return its main text content with markup/scripts stripped. Use after " +
    "web_search when a snippet is not enough and the full article, documentation or pricing table is needed. " +
    "Returns plain text truncated to maxChars. Non-http(s) schemes and private/loopback addresses are rejected " +
    "for SSRF safety; a fetch failure is returned as a readable error, not a crash.",
  inputSchema: {
    type: "object",
    properties: {
      url: {
        type: "string",
        description: "Absolute http(s) URL to fetch. Must be a public address (no localhost/private IP).",
      },
      maxChars: {
        type: "number",
        description: "Maximum characters of extracted text to return (1000-50000, default 8000).",
        minimum: 1000,
        maximum: 50000,
        default: 8000,
      },
    },
    required: ["url"],
  },
} as const;

// --- JSON-RPC plumbing -----------------------------------------------------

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

function textResult(text: string, isError = false): Record<string, unknown> {
  return { content: [{ type: "text", text }], ...(isError ? { isError: true } : {}) };
}

function stringArg(args: Record<string, unknown>, key: string): string {
  const value = args[key];
  if (value === undefined || value === null) {
    throw new RpcError(JsonRpcErrorCode.InvalidParams, `Missing required parameter: ${key}`);
  }
  if (typeof value !== "string" || value.trim() === "") {
    throw new RpcError(JsonRpcErrorCode.InvalidParams, `Parameter ${key} must be a non-empty string`);
  }
  return value.trim();
}

function intArg(args: Record<string, unknown>, key: string, fallback: number, min: number, max: number): number {
  const value = args[key];
  if (value === undefined || value === null) return fallback;
  if (typeof value !== "number" || !Number.isInteger(value) || value < min || value > max) {
    throw new RpcError(
      JsonRpcErrorCode.InvalidParams,
      `Parameter ${key} must be an integer between ${min} and ${max}`,
    );
  }
  return value;
}

function objectParams(params: unknown): Record<string, unknown> {
  return params && typeof params === "object" && !Array.isArray(params) ? (params as Record<string, unknown>) : {};
}

async function callTool(name: string, rawArgs: unknown, deps: WebSearchToolDeps): Promise<Record<string, unknown>> {
  const args = objectParams(rawArgs);
  if (name === "web_search") {
    const query = stringArg(args, "query");
    const limit = intArg(args, "limit", 6, 1, 10);
    try {
      const hits = await deps.search(query, { limit });
      if (hits.length === 0) {
        return textResult(`No web results found for "${query}". Try a broader query or check your network connection.`);
      }
      const lines = hits.map(
        (hit: WebSearchHit, index: number) =>
          `${index + 1}. ${hit.title}\n   URL: ${hit.url}\n   ${hit.snippet}`.trimEnd(),
      );
      return textResult(lines.join("\n\n"));
    } catch (error) {
      return textResult(`Web search failed for "${query}": ${errorMessage(error)}`, true);
    }
  }
  if (name === "web_fetch") {
    const url = stringArg(args, "url");
    const maxChars = intArg(args, "maxChars", 8000, 1000, 50000);
    try {
      const text = await deps.fetch(url, { maxChars });
      if (!text) return textResult(`No readable content could be extracted from ${url}.`);
      return textResult(text);
    } catch (error) {
      return textResult(`Failed to fetch ${url}: ${errorMessage(error)}`, true);
    }
  }
  throw new RpcError(JsonRpcErrorCode.MethodNotFound, `Unknown tool: ${name}`);
}

/** Handle one JSON-RPC message. Returns null for notifications (no reply). */
async function handleMessage(message: unknown, deps: WebSearchToolDeps): Promise<RpcResponse | null> {
  if (!message || typeof message !== "object" || (message as { jsonrpc?: unknown }).jsonrpc !== "2.0") {
    return errorResponse(null, JsonRpcErrorCode.InvalidRequest, "Invalid JSON-RPC request");
  }
  const msg = message as { id?: number | string | null; method?: unknown; params?: unknown };
  // JSON-RPC 2.0: a notification is identified solely by the ABSENCE of `id`.
  const hasId = Object.prototype.hasOwnProperty.call(msg, "id");
  const method = msg.method;
  if (typeof method !== "string") {
    return hasId ? errorResponse(msg.id ?? null, JsonRpcErrorCode.InvalidRequest, "Missing method") : null;
  }
  // Notifications (including `notifications/initialized`) never get a reply.
  if (!hasId) return null;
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
          serverInfo: { name: WEB_SEARCH_MCP_SERVER_NAME, version: SERVER_VERSION },
        };
        break;
      }
      case "ping":
        result = {};
        break;
      case "tools/list":
        result = { tools: [SEARCH_TOOL, FETCH_TOOL] };
        break;
      case "tools/call": {
        const params = objectParams(msg.params);
        if (typeof params.name !== "string") {
          throw new RpcError(JsonRpcErrorCode.InvalidParams, "Missing required parameter: name");
        }
        result = await callTool(params.name, params.arguments, deps);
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

/** Start the loopback MCP server. Idempotent stop releases the port. */
export async function startWebSearchMcpServer(options: WebSearchMcpOptions = {}): Promise<WebSearchMcpServer> {
  const deps: WebSearchToolDeps = {
    search: options.search ?? ((query, opts) => searchWeb(query, opts)),
    fetch: options.fetch ?? ((url, opts) => fetchPageText(url, opts)),
  };
  const token = options.token ?? randomUUID();

  let stopped = false;
  const sockets = new Set<Socket>();
  let server: Server | null = null;

  const handleHttp = async (request: IncomingMessage, response: ServerResponse): Promise<void> => {
    if (request.method !== "POST") {
      response.writeHead(405, { allow: "POST" });
      response.end();
      return;
    }
    // Never log the token (nor the request headers) — this endpoint is local,
    // but the secret still must not leak into Output logs.
    if (request.headers[WEB_SEARCH_MCP_TOKEN_HEADER] !== token) {
      response.writeHead(401, { "content-type": "text/plain" });
      response.end("unauthorized");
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
      // JSON-RPC 2.0: an empty batch is an Invalid Request (not a 202).
      response.writeHead(400, { "content-type": "application/json" });
      response.end(JSON.stringify(errorResponse(null, JsonRpcErrorCode.InvalidRequest, "Empty batch is not allowed")));
      return;
    }
    const messages: unknown[] = batch ? (parsed as unknown[]) : [parsed];
    const replies: RpcResponse[] = [];
    for (const message of messages) {
      const reply = await handleMessage(message, deps);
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
      const current = active;
      current.close((error) => (error ? reject(error) : resolve()));
      // Node 16's server.close() does not close idle keep-alive sockets;
      // destroy them so the port is released promptly and tests never hang.
      for (const socket of sockets) socket.destroy();
      sockets.clear();
    });

  return { url, token, stop };
}
