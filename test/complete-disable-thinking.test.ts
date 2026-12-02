import { createServer, type Server, type ServerResponse } from "node:http";
import type { AddressInfo } from "node:net";
import { afterEach, describe, expect, it } from "vitest";
import {
  deepMergeExtraBody,
  streamChatCompletion,
  type CompletionResult,
} from "../src/acp/complete.js";
import {
  createInternalCompletion,
  DISABLE_THINKING_EXTRA_BODY,
  THINKING_DISABLED_EXTRA_BODY,
} from "../src/acp/internal-completion.js";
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
// createInternalCompletion: ordered shape fallback + endpoint latch
// ---------------------------------------------------------------------------

describe("createInternalCompletion: disable-thinking shape chain", () => {
  it("sends thinking.type=disabled first (not chat_template_kwargs) and marks the result", async () => {
    const gw = await fakeGateway((_call, res) => sse(res, [contentDelta("OK"), DONE]));
    const complete = createInternalCompletion(gw.endpoint, "flash-lite");
    const result = await complete("prompt", OPTS);
    expect(gw.bodies).toHaveLength(1);
    expect(gw.bodies[0]).toMatchObject({ thinking: { type: "disabled" } });
    expect(gw.bodies[0]).not.toHaveProperty("chat_template_kwargs");
    expect(result).toEqual({
      text: "OK",
      reason: "complete",
      reasoningDisabled: true,
      reasoningDisableFallback: false,
      thinkingMode: "thinking-disabled",
      thinkingShapeFallback: false,
    });
    // Both shape constants describe the two known spellings.
    expect(THINKING_DISABLED_EXTRA_BODY).toEqual({ thinking: { type: "disabled" } });
  });

  it("falls back from thinking-disabled to chat-template on a 4xx and latches the winner", async () => {
    const gw = await fakeGateway((call, res) => {
      if (call === 1) {
        res.writeHead(400, { "content-type": "application/json" });
        res.end(JSON.stringify({ error: { message: "unsupported parameter" } }));
        return;
      }
      sse(res, [contentDelta("OK"), DONE]);
    });
    const complete = createInternalCompletion(gw.endpoint, "flash-lite");
    const first = await complete("first", OPTS);
    expect(gw.bodies).toHaveLength(2);
    expect(gw.bodies[0]).toMatchObject({ thinking: { type: "disabled" } });
    expect(gw.bodies[1]).toMatchObject({ chat_template_kwargs: { enable_thinking: false } });
    expect(gw.bodies[1]).not.toHaveProperty("thinking");
    expect(first).toMatchObject({
      text: "OK",
      thinkingMode: "chat-template",
      thinkingShapeFallback: true,
      reasoningDisableFallback: true,
    });

    // LATCH: the second call goes straight to shape #2 — no shape #1 probe.
    const second = await complete("second", OPTS);
    expect(gw.bodies).toHaveLength(3);
    expect(gw.bodies[2]).toMatchObject({ chat_template_kwargs: { enable_thinking: false } });
    expect(gw.bodies[2]).not.toHaveProperty("thinking");
    expect(second).toMatchObject({ text: "OK", thinkingMode: "chat-template" });
  });

  it("reuses the latch across two factory instances for the same baseUrl+model", async () => {
    // A different internal task (enhance vs index) creates its own factory;
    // the process-wide latch must still spare it the failed shape #1 probe.
    const gw = await fakeGateway((call, res) => {
      if (call === 1) {
        res.writeHead(400);
        res.end();
        return;
      }
      sse(res, [contentDelta("OK"), DONE]);
    });
    const first = createInternalCompletion(gw.endpoint, "flash-lite");
    expect((await first("one", OPTS)).thinkingMode).toBe("chat-template");
    expect(gw.bodies).toHaveLength(2);

    const second = createInternalCompletion(gw.endpoint, "flash-lite");
    expect((await second("two", OPTS)).thinkingMode).toBe("chat-template");
    expect(gw.bodies).toHaveLength(3);
    expect(gw.bodies[2]).toMatchObject({ chat_template_kwargs: { enable_thinking: false } });
    expect(gw.bodies[2]).not.toHaveProperty("thinking");
  });

  it("keys the latch by model as well as baseUrl", async () => {
    const gw = await fakeGateway((call, res) => {
      if (call === 1) {
        res.writeHead(400);
        res.end();
        return;
      }
      sse(res, [contentDelta("OK"), DONE]);
    });
    await createInternalCompletion(gw.endpoint, "model-A")("one", OPTS);
    expect(gw.bodies).toHaveLength(2);
    await createInternalCompletion(gw.endpoint, "model-B")("two", OPTS);
    expect(gw.bodies).toHaveLength(3);
    // A different model does NOT inherit model-A's latched shape.
    expect(gw.bodies[2]).toMatchObject({ thinking: { type: "disabled" } });
  });

  it("drops every extra field when both shapes are rejected, then latches the bare body", async () => {
    const gw = await fakeGateway((call, res) => {
      if (call <= 2) {
        res.writeHead(400);
        res.end();
        return;
      }
      sse(res, [contentDelta("OK"), DONE]);
    });
    const complete = createInternalCompletion(gw.endpoint, "flash-lite");
    const result = await complete("prompt", OPTS);
    expect(gw.bodies).toHaveLength(3);
    expect(gw.bodies[0]).toHaveProperty("thinking");
    expect(gw.bodies[1]).toHaveProperty("chat_template_kwargs");
    expect(Object.keys(gw.bodies[2]!).sort()).toEqual(["messages", "model", "stream"]);
    expect(result).toMatchObject({
      text: "OK",
      reasoningDisabled: false,
      reasoningDisableFallback: true,
      thinkingMode: "none",
      thinkingShapeFallback: true,
    });

    // Nothing is re-probed after the chain settled on "none".
    await complete("again", OPTS);
    expect(gw.bodies).toHaveLength(4);
    expect(Object.keys(gw.bodies[3]!).sort()).toEqual(["messages", "model", "stream"]);
  });

  it("advances to chat-template when thinking.type=disabled yields only reasoning", async () => {
    const gw = await fakeGateway((call, res) => {
      if (call === 1) {
        sse(res, [reasoningDelta("thinking ".repeat(20)), DONE]);
        return;
      }
      sse(res, [contentDelta("OK"), DONE]);
    });
    const complete = createInternalCompletion(gw.endpoint, "flash-lite");
    const result = await complete("prompt", OPTS);
    expect(gw.bodies).toHaveLength(2);
    expect(gw.bodies[1]).toMatchObject({ chat_template_kwargs: { enable_thinking: false } });
    expect(result).toMatchObject({ text: "OK", thinkingMode: "chat-template" });
  });

  it("keeps the failed result when no shape produces a body", async () => {
    const gw = await fakeGateway((_call, res) => {
      res.writeHead(400);
      res.end();
    });
    const complete = createInternalCompletion(gw.endpoint, "flash-lite");
    const result: CompletionResult = await complete("prompt", OPTS);
    expect(gw.bodies).toHaveLength(3);
    expect(result).toMatchObject({
      text: "",
      reason: "failed",
      httpStatus: 400,
      thinkingMode: "none",
      thinkingShapeFallback: true,
    });
  });

  it("salvages a JSON envelope from delta.reasoning when the task opts in", async () => {
    const json = JSON.stringify({
      root: "# Project Index\n- @.iflow/index/root.md\n",
      upsertCards: [{ path: "modules/a.md", content: "LLM summary" }],
      removePaths: [],
    });
    const senseDelta = (t: string) =>
      `data: ${JSON.stringify({ choices: [{ delta: { reasoning: t } }] })}`;
    const gw = await fakeGateway((_call, res) =>
      sse(res, [senseDelta(`思考\n\`\`\`json\n${json}\n\`\`\``), DONE]),
    );
    // Index generation is the structured-output task that enables salvage.
    const complete = createInternalCompletion(gw.endpoint, "flash-lite", {
      salvageFromReasoning: true,
    });
    const result = await complete("prompt", OPTS);
    // The salvage produced a usable body, so no fallback was dispatched.
    expect(gw.bodies).toHaveLength(1);
    expect(JSON.parse(result.text)).toEqual(JSON.parse(json));
    expect(result).toMatchObject({
      reason: "complete",
      salvagedFromReasoning: true,
      reasoningDisabled: true,
      thinkingMode: "thinking-disabled",
      thinkingShapeFallback: false,
    });
    expect(result.reasoningChars).toBeGreaterThan(0);
  });

  it("does NOT promote reasoning JSON when salvage is left at its default (prose tasks)", async () => {
    const json = JSON.stringify({ title: "stolen from thinking" });
    const senseDelta = (t: string) =>
      `data: ${JSON.stringify({ choices: [{ delta: { reasoning: t } }] })}`;
    const gw = await fakeGateway((_call, res) =>
      sse(res, [senseDelta(`思考\n\`\`\`json\n${json}\n\`\`\``), DONE]),
    );
    const complete = createInternalCompletion(gw.endpoint, "flash-lite");
    const result = await complete("rewrite this prose", OPTS);
    expect(result.text).toBe("");
    expect(result.reason).toBe("empty-content");
    expect(result).not.toHaveProperty("salvagedFromReasoning");
    // Every shape was reasoning-only, so the chain settled on the bare body.
    expect(gw.bodies).toHaveLength(3);
    expect(Object.keys(gw.bodies[2]!).sort()).toEqual(["messages", "model", "stream"]);
  });

  it("skips the disable-thinking field entirely when explicitly switched off", async () => {
    const gw = await fakeGateway((_call, res) => sse(res, [contentDelta("OK"), DONE]));
    const complete = createInternalCompletion(gw.endpoint, "flash-lite", {
      disableThinking: false,
    });
    const result = await complete("prompt", OPTS);
    expect(gw.bodies).toHaveLength(1);
    expect(Object.keys(gw.bodies[0]!).sort()).toEqual(["messages", "model", "stream"]);
    expect(gw.bodies[0]).toEqual({
      model: "flash-lite",
      messages: [{ role: "user", content: "prompt" }],
      stream: true,
    });
    // Opt-out is field-for-field identical to the bare transport result.
    expect(result).toEqual({ text: "OK", reason: "complete" });
  });
});