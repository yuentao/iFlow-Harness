import { createServer, type Server, type ServerResponse } from "node:http";
import type { AddressInfo } from "node:net";
import { afterEach, describe, expect, it } from "vitest";
import { parseSseLine, streamChatCompletion } from "../src/acp/complete.js";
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

/** SenseTime-style gateway: thinking lives in `delta.reasoning`. */
function senseReasoningDelta(text: string): string {
  return `data: ${JSON.stringify({ choices: [{ delta: { reasoning: text } }] })}`;
}

/** A JSON envelope representative of what the index adapter validates. */
function jsonEnvelope(): string {
  return JSON.stringify({
    root: "# Project Index\n- @.iflow/index/root.md\n",
    upsertCards: [{ path: "modules/a.md", content: "LLM summary" }],
    removePaths: [],
  });
}

describe("streamChatCompletion: reasoning salvage (opt-in)", () => {
  const SALVAGE = { timeoutMs: 5_000, idleMs: 1_000, salvageFromReasoning: true };
  const LEGACY = { timeoutMs: 5_000, idleMs: 1_000 };

  it("promotes a JSON envelope carried only by SenseTime delta.reasoning", async () => {
    const json = jsonEnvelope();
    const endpoint = await endpointWith((res) =>
      stream(res, [senseReasoningDelta(`思考中\n\`\`\`json\n${json}\n\`\`\``), DONE]),
    );
    const result = await streamChatCompletion(endpoint, "flash-lite", "prompt", SALVAGE);
    expect(JSON.parse(result.text)).toEqual(JSON.parse(json));
    expect(result.reason).toBe("complete");
    expect(result.salvagedFromReasoning).toBe(true);
  });

  it("reports empty-content when delta.reasoning is plain thinking", async () => {
    const thinking = "thinking ".repeat(100);
    const endpoint = await endpointWith((res) => stream(res, [senseReasoningDelta(thinking), DONE]));
    const result = await streamChatCompletion(endpoint, "flash-lite", "prompt", SALVAGE);
    expect(result).toEqual({ text: "", reason: "empty-content", reasoningChars: thinking.length });
  });

  it("rejects a balanced-but-invalid JSON candidate (caller validation would fail)", async () => {
    const thinking = "思考 {不是JSON} 结束";
    const endpoint = await endpointWith((res) =>
      stream(res, [senseReasoningDelta(thinking), DONE]),
    );
    const result = await streamChatCompletion(endpoint, "flash-lite", "prompt", SALVAGE);
    expect(result).toEqual({ text: "", reason: "empty-content", reasoningChars: thinking.length });
  });

  it("strips thinking blocks from content and keeps only the surviving body", async () => {
    const endpoint = await endpointWith((res) =>
      stream(res, [
        reasoningDelta("internal"),
        contentDelta("前言<thinking>秘密</thinking>正文"),
        DONE,
      ]),
    );
    const result = await streamChatCompletion(endpoint, "flash-lite", "prompt", SALVAGE);
    expect(result).toEqual({ text: "前言正文", reason: "complete", reasoningChars: 8 });
  });

  it("accumulates both delta.reasoning and delta.reasoning_content", async () => {
    const json = jsonEnvelope();
    const half = Math.ceil(json.length / 2);
    const endpoint = await endpointWith((res) =>
      stream(res, [reasoningDelta(json.slice(0, half)), senseReasoningDelta(json.slice(half)), DONE]),
    );
    const result = await streamChatCompletion(endpoint, "flash-lite", "prompt", SALVAGE);
    expect(JSON.parse(result.text)).toEqual(JSON.parse(json));
    expect(result.reason).toBe("complete");
    expect(result.salvagedFromReasoning).toBe(true);
  });

  it("never reads reasoning when the switch is off (exact legacy result)", async () => {
    const endpoint = await endpointWith((res) =>
      stream(res, [senseReasoningDelta(jsonEnvelope()), contentDelta("hello"), DONE]),
    );
    const result = await streamChatCompletion(endpoint, "flash-lite", "prompt", LEGACY);
    // Field-by-field identity: no stripThinkingBlocks, no salvage marker.
    expect(result).toEqual({ text: "hello", reason: "complete" });
  });

  it("keeps empty-content when the body is empty and the switch is off", async () => {
    const endpoint = await endpointWith((res) => stream(res, [senseReasoningDelta(jsonEnvelope()), DONE]));
    const result = await streamChatCompletion(endpoint, "flash-lite", "prompt", LEGACY);
    expect(result).toEqual({ text: "", reason: "empty-content" });
  });

  it("parseSseLine reads reasoning fields only when a buffer is supplied", () => {
    const line = senseReasoningDelta("内部思考");
    expect(parseSseLine(line)).toBe("");
    const buffer = { value: "" };
    expect(parseSseLine(line, buffer)).toBe("");
    expect(buffer.value).toBe("内部思考");
    expect(parseSseLine(contentDelta("正文"), buffer)).toBe("正文");
    expect(buffer.value).toBe("内部思考"); // content never enters the buffer
  });

  it("reports reasoningChars on a thinking-only timeout for salvage callers", async () => {
    const thinking = "still thinking ";
    const endpoint = await endpointWith((res) => {
      res.writeHead(200, { "content-type": "text/event-stream" });
      res.write(`${reasoningDelta(thinking)}\n\n`);
      // Never end: only the client's ceiling settles this turn.
    });
    const result = await streamChatCompletion(endpoint, "flash-lite", "prompt", {
      timeoutMs: 150,
      idleMs: 0,
      salvageFromReasoning: true,
    });
    expect(result).toEqual({ text: "", reason: "timeout", reasoningChars: thinking.length });
  });

  it("leaves reasoningChars off the result for default (no-salvage) callers", async () => {
    const endpoint = await endpointWith((res) =>
      stream(res, [reasoningDelta("thinking ".repeat(20)), DONE]),
    );
    const result = await streamChatCompletion(endpoint, "flash-lite", "prompt", LEGACY);
    // Field-by-field identity: the diagnostic never leaks to legacy callers.
    expect(result).toEqual({ text: "", reason: "empty-content" });
  });
});
