import { createServer, type Server, type ServerResponse } from "node:http";
import type { AddressInfo } from "node:net";
import { afterEach, describe, expect, it } from "vitest";
import {
  deepMergeExtraBody,
  streamChatCompletion,
  type CompletionResult,
} from "../src/acp/complete.js";
import { createDirectCompletion, DISABLE_THINKING_EXTRA_BODY } from "../src/memory/init-index.js";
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

/** Captured request body + a scripted responder for one fake gateway. */
interface FakeGateway {
  endpoint: ActiveEndpoint;
  /** Request bodies in arrival order. */
  bodies: Array<Record<string, unknown>>;
}

/**
 * A throwaway local gateway that records every parsed JSON body and lets
 * each test script a per-call response (so we can make call #1 reject and
 * call #2 succeed — the exact fallback scenario).
 */
async function fakeGateway(
  respond: (call: number, res: ServerResponse) => void,
): Promise<FakeGateway> {
  const bodies: Array<Record<string, unknown>> = [];
  const server = createServer((req, res) => {
    let raw = "";
    req.setEncoding("utf8");
    req.on("data", (chunk: string) => {
      raw += chunk;
    });
    req.on("end", () => {
      bodies.push(JSON.parse(raw) as Record<string, unknown>);
      respond(bodies.length, res);
    });
  });
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  openServers.push(server);
  const address = server.address() as AddressInfo;
  return {
    endpoint: {
      baseUrl: `http://127.0.0.1:${address.port}/v1`,
      apiKey: "test-key",
      modelName: "flash-lite",
    },
    bodies,
  };
}

function sse(res: ServerResponse, lines: string[]): void {
  res.writeHead(200, { "content-type": "text/event-stream" });
  for (const line of lines) res.write(`${line}\n\n`);
  res.end();
}

const reasoningDelta = (t: string) =>
  `data: ${JSON.stringify({ choices: [{ delta: { reasoning_content: t } }] })}`;
const contentDelta = (t: string) =>
  `data: ${JSON.stringify({ choices: [{ delta: { content: t } }] })}`;
const DONE = "data: [DONE]";

const OPTS = { timeoutMs: 5_000, idleMs: 1_000 };

// ---------------------------------------------------------------------------
// deepMergeExtraBody (pure)
// ---------------------------------------------------------------------------

describe("deepMergeExtraBody", () => {
  it("returns the base object untouched when no extra fields are supplied", () => {
    const base = { model: "m", messages: [], stream: true };
    expect(deepMergeExtraBody(base, undefined)).toBe(base);
  });

  it("deep-merges nested plain objects and lets the caller win on collisions", () => {
    const merged = deepMergeExtraBody(
      { model: "default", stream: true, chat_template_kwargs: { top_p: 0.9, enable_thinking: true } },
      { model: "override", chat_template_kwargs: { enable_thinking: false } },
    );
    expect(merged).toEqual({
      model: "override",
      stream: true,
      chat_template_kwargs: { top_p: 0.9, enable_thinking: false },
    });
  });

  it("does not mutate either input object", () => {
    const base = { nested: { a: 1 } };
    const extra = { nested: { b: 2 } };
    deepMergeExtraBody(base, extra);
    expect(base).toEqual({ nested: { a: 1 } });
    expect(extra).toEqual({ nested: { b: 2 } });
  });
});

// ---------------------------------------------------------------------------
// streamChatCompletion request body contract
// ---------------------------------------------------------------------------

describe("streamChatCompletion: request body", () => {
  it("keeps the exact legacy body when no extraBody is passed", async () => {
    const gw = await fakeGateway((_call, res) => sse(res, [contentDelta("hi"), DONE]));
    await streamChatCompletion(gw.endpoint, "flash-lite", "prompt", OPTS);
    expect(gw.bodies).toHaveLength(1);
    expect(gw.bodies[0]).toEqual({
      model: "flash-lite",
      messages: [{ role: "user", content: "prompt" }],
      stream: true,
    });
    // Exact key set — no new fields leak into existing callers' requests.
    expect(Object.keys(gw.bodies[0]!).sort()).toEqual(["messages", "model", "stream"]);
  });

  it("merges extraBody into the body, deep-merging nested objects", async () => {
    const gw = await fakeGateway((_call, res) => sse(res, [contentDelta("hi"), DONE]));
    await streamChatCompletion(gw.endpoint, "flash-lite", "prompt", {
      ...OPTS,
      extraBody: { ...DISABLE_THINKING_EXTRA_BODY, temperature: 0 },
    });
    expect(gw.bodies[0]).toEqual({
      model: "flash-lite",
      messages: [{ role: "user", content: "prompt" }],
      stream: true,
      temperature: 0,
      chat_template_kwargs: { enable_thinking: false },
    });
  });

  it("exposes httpStatus on a non-2xx response while keeping reason failed", async () => {
    const gw = await fakeGateway((_call, res) => {
      res.writeHead(400, { "content-type": "application/json" });
      res.end(JSON.stringify({ error: { message: "unsupported parameter" } }));
    });
    const result = await streamChatCompletion(gw.endpoint, "flash-lite", "prompt", OPTS);
    expect(result).toEqual({ text: "", reason: "failed", httpStatus: 400 });
  });
});

// ---------------------------------------------------------------------------
// createDirectCompletion: disable-thinking strategy + fallback
// ---------------------------------------------------------------------------

describe("createDirectCompletion: disable-thinking", () => {
  it("sends the disable-thinking field by default and marks the result", async () => {
    const gw = await fakeGateway((_call, res) => sse(res, [contentDelta("OK"), DONE]));
    const complete = createDirectCompletion(gw.endpoint, "flash-lite");
    const result = await complete("prompt", OPTS);
    expect(gw.bodies).toHaveLength(1);
    expect(gw.bodies[0]).toMatchObject({ chat_template_kwargs: { enable_thinking: false } });
    expect(result).toEqual({ text: "OK", reason: "complete", reasoningDisabled: true });
  });

  it("retries without the field when the gateway rejects it with 4xx, then succeeds", async () => {
    const gw = await fakeGateway((call, res) => {
      if (call === 1) {
        res.writeHead(400, { "content-type": "application/json" });
        res.end(JSON.stringify({ error: { message: "unsupported parameter" } }));
        return;
      }
      sse(res, [contentDelta("OK"), DONE]);
    });
    const complete = createDirectCompletion(gw.endpoint, "flash-lite");
    const result = await complete("prompt", OPTS);
    expect(gw.bodies).toHaveLength(2);
    expect(gw.bodies[0]).toMatchObject({ chat_template_kwargs: { enable_thinking: false } });
    // The retry carries NO extra field at all.
    expect(Object.keys(gw.bodies[1]!).sort()).toEqual(["messages", "model", "stream"]);
    expect(result).toEqual({
      text: "OK",
      reason: "complete",
      reasoningDisabled: false,
      reasoningDisableFallback: true,
    });
  });

  it("retries without the field on a reasoning-only (empty-content) reply", async () => {
    const gw = await fakeGateway((call, res) => {
      if (call === 1) {
        sse(res, [reasoningDelta("thinking ".repeat(20)), DONE]);
        return;
      }
      sse(res, [contentDelta("OK"), DONE]);
    });
    const complete = createDirectCompletion(gw.endpoint, "flash-lite");
    const result = await complete("prompt", OPTS);
    expect(gw.bodies).toHaveLength(2);
    expect(gw.bodies[1]).not.toHaveProperty("chat_template_kwargs");
    expect(result).toEqual({
      text: "OK",
      reason: "complete",
      reasoningDisabled: false,
      reasoningDisableFallback: true,
    });
  });

  it("never re-sends the field after a fallback within the same run", async () => {
    const gw = await fakeGateway((call, res) => {
      if (call === 1) {
        res.writeHead(400);
        res.end();
        return;
      }
      sse(res, [contentDelta(`OK${call}`), DONE]);
    });
    const complete = createDirectCompletion(gw.endpoint, "flash-lite");
    // Batch 1: rejected with the field, retried without, succeeded.
    await complete("first", OPTS);
    // Batch 2 + 3: the latch remembers "unsupported" — one call each, no field.
    await complete("second", OPTS);
    await complete("third", OPTS);
    expect(gw.bodies).toHaveLength(4);
    expect(gw.bodies[0]).toHaveProperty("chat_template_kwargs");
    for (const body of gw.bodies.slice(1)) {
      expect(body).not.toHaveProperty("chat_template_kwargs");
    }
  });

  it("keeps the failed result when the no-field retry also fails", async () => {
    const gw = await fakeGateway((_call, res) => {
      res.writeHead(400);
      res.end();
    });
    const complete = createDirectCompletion(gw.endpoint, "flash-lite");
    const result: CompletionResult = await complete("prompt", OPTS);
    expect(gw.bodies).toHaveLength(2);
    expect(result).toEqual({
      text: "",
      reason: "failed",
      httpStatus: 400,
      reasoningDisabled: false,
      reasoningDisableFallback: true,
    });
  });

  it("salvages a JSON envelope from delta.reasoning without a fallback retry", async () => {
    const json = JSON.stringify({
      root: "# 项目索引\n- @.iflow/index/root.md\n",
      upsertCards: [{ path: "modules/a.md", content: "LLM summary" }],
      removePaths: [],
    });
    const senseDelta = (t: string) =>
      `data: ${JSON.stringify({ choices: [{ delta: { reasoning: t } }] })}`;
    const gw = await fakeGateway((_call, res) =>
      sse(res, [senseDelta(`思考\n\`\`\`json\n${json}\n\`\`\``), DONE]),
    );
    const complete = createDirectCompletion(gw.endpoint, "flash-lite");
    const result = await complete("prompt", OPTS);
    // The salvage produced a usable body, so empty-content was avoided and
    // the disable-thinking fallback retry was never dispatched.
    expect(gw.bodies).toHaveLength(1);
    expect(JSON.parse(result.text)).toEqual(JSON.parse(json));
    expect(result).toMatchObject({
      reason: "complete",
      salvagedFromReasoning: true,
      reasoningDisabled: true,
    });
  });

  it("skips the disable-thinking field entirely when disabled", async () => {
    const gw = await fakeGateway((_call, res) => sse(res, [contentDelta("OK"), DONE]));
    const complete = createDirectCompletion(gw.endpoint, "flash-lite", false);
    const result = await complete("prompt", OPTS);
    expect(gw.bodies).toHaveLength(1);
    expect(Object.keys(gw.bodies[0]!).sort()).toEqual(["messages", "model", "stream"]);
    expect(result).toEqual({ text: "OK", reason: "complete", reasoningDisabled: false });
  });
});