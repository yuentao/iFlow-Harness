import { createServer, type Server, type ServerResponse } from "node:http";
import type { AddressInfo } from "node:net";
import { afterEach, describe, expect, it } from "vitest";
import { streamChatCompletion } from "../src/acp/complete.js";
import type { ActiveEndpoint } from "../src/acp/models-query.js";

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

/** A throwaway local gateway speaking OpenAI-compatible SSE over plain http. */
async function endpointWith(handler: (res: ServerResponse) => void): Promise<ActiveEndpoint> {
  const server = createServer((_req, res) => handler(res));
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  openServers.push(server);
  const address = server.address() as AddressInfo;
  return {
    baseUrl: `http://127.0.0.1:${address.port}/v1`,
    apiKey: "test-key",
    modelName: "flash-lite",
  };
}

function stream(res: ServerResponse, lines: string[], close = true): void {
  res.writeHead(200, { "content-type": "text/event-stream" });
  for (const line of lines) res.write(`${line}\n\n`);
  if (close) res.end();
}

function reasoningDelta(text: string): string {
  return `data: ${JSON.stringify({ choices: [{ delta: { reasoning_content: text } }] })}`;
}

function contentDelta(text: string): string {
  return `data: ${JSON.stringify({ choices: [{ delta: { content: text } }] })}`;
}

const DONE = "data: [DONE]";

describe("streamChatCompletion: empty-content vs failed", () => {
  it("reports empty-content when only reasoning deltas stream before [DONE]", async () => {
    const endpoint = await endpointWith((res) =>
      stream(res, [reasoningDelta("thinking ".repeat(100)), DONE]),
    );
    const result = await streamChatCompletion(endpoint, "flash-lite", "prompt", {
      timeoutMs: 5_000,
      idleMs: 1_000,
    });
    expect(result).toEqual({ text: "", reason: "empty-content" });
  });

  it("reports empty-content when the gateway closes after reasoning without [DONE]", async () => {
    const endpoint = await endpointWith((res) => stream(res, [reasoningDelta("thinking only")]));
    const result = await streamChatCompletion(endpoint, "flash-lite", "prompt", {
      timeoutMs: 5_000,
      idleMs: 1_000,
    });
    expect(result).toEqual({ text: "", reason: "empty-content" });
  });

  it("still returns complete with the accumulated content when content deltas arrive", async () => {
    const endpoint = await endpointWith((res) =>
      stream(res, [reasoningDelta("internal"), contentDelta("hello "), contentDelta("world"), DONE]),
    );
    const result = await streamChatCompletion(endpoint, "flash-lite", "prompt", {
      timeoutMs: 5_000,
      idleMs: 1_000,
    });
    expect(result).toEqual({ text: "hello world", reason: "complete" });
  });

  it("still reports timeout when the ceiling fires with reasoning-only data", async () => {
    const endpoint = await endpointWith((res) => {
      res.writeHead(200, { "content-type": "text/event-stream" });
      res.write(`${reasoningDelta("still thinking")}\n\n`);
      // Deliberately never end: only the client's ceiling settles this turn.
    });
    const result = await streamChatCompletion(endpoint, "flash-lite", "prompt", {
      timeoutMs: 150,
      idleMs: 0,
    });
    expect(result).toEqual({ text: "", reason: "timeout" });
  });

  it("keeps failed for an HTTP 200 response that never produced SSE data", async () => {
    const endpoint = await endpointWith((res) => {
      res.writeHead(200, { "content-type": "text/event-stream" });
      res.end();
    });
    const result = await streamChatCompletion(endpoint, "flash-lite", "prompt", {
      timeoutMs: 5_000,
      idleMs: 1_000,
    });
    expect(result).toEqual({ text: "", reason: "failed" });
  });
});
