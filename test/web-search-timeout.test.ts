import { describe, it, expect, vi, beforeEach } from "vitest";
import { fetchPageText, searchWeb, __clearWebSearchCacheForTests } from "../src/acp/web-search.js";

type Handler = (...args: any[]) => void;

/**
 * Shared fake-socket state for both node:http and node:https. `request()`
 * returns a request whose `end()` does nothing, so a fetch stays pending
 * until the test explicitly invokes the captured setTimeout callback. That
 * mirrors the old bug's dangerous case: destroy() that emits no 'error'.
 *
 * Engines now run in parallel, so timeouts are stored in an array (one per
 * request) instead of a single slot.
 */
const h = vi.hoisted(() => {
  const state: {
    handlers: Record<string, Handler[]>;
    timeoutCbs: Array<() => void>;
    destroyCalls: number;
    destroyEmitsError: boolean;
    requests: number;
  } = {
    handlers: {},
    timeoutCbs: [],
    destroyCalls: 0,
    destroyEmitsError: true,
    requests: 0,
  };
  const makeReq = () => {
    const req: any = {
      setTimeout(_ms: number, fn: () => void) {
        state.timeoutCbs.push(fn);
        return req;
      },
      on(event: string, fn: Handler) {
        (state.handlers[event] ??= []).push(fn);
        return req;
      },
      destroy() {
        state.destroyCalls += 1;
        if (state.destroyEmitsError) {
          for (const fn of state.handlers["error"] ?? []) fn(new Error("socket hang up"));
        }
        return req;
      },
      end() {
        return req;
      },
    };
    return req;
  };
  const reset = () => {
    state.handlers = {};
    state.timeoutCbs = [];
    state.destroyCalls = 0;
    state.destroyEmitsError = true;
    state.requests = 0;
  };
  return { state, makeReq, reset };
});

vi.mock("node:http", () => ({
  request: vi.fn(() => {
    h.state.requests += 1;
    return h.makeReq();
  }),
}));
vi.mock("node:https", () => ({
  request: vi.fn(() => {
    h.state.requests += 1;
    return h.makeReq();
  }),
}));
// Keep the SSRF pre-check off the network: every hostname resolves public.
vi.mock("node:dns/promises", () => ({
  lookup: vi.fn(async () => [{ address: "93.184.216.34", family: 4 }]),
}));

/** Let pending promise continuations (and one macrotask) run. */
const flush = () => new Promise<void>((resolve) => setImmediate(resolve));

/** Fire every captured request timeout once. */
const fireAllTimeouts = () => {
  const cbs = h.state.timeoutCbs.splice(0);
  for (const cb of cbs) cb();
};

/** Count how many times each `new Promise(...)` resolves during `run()`. */
function withResolveCounts(
  run: () => Promise<unknown>,
): { promise: Promise<unknown>; counts: () => number[] } {
  const Native = globalThis.Promise as any;
  const counts: number[] = [];
  class CountingPromise extends Native {
    // `await` calls .then() on the promise, which otherwise clones this
    // subclass via Symbol.species and would count the derived promise too.
    static get [Symbol.species]() {
      return Native as PromiseConstructor;
    }
    constructor(executor: any) {
      super((resolve: any, reject: any) => {
        const index = counts.length;
        counts[index] = 0;
        executor(
          (value: any) => {
            counts[index] = (counts[index] ?? 0) + 1;
            resolve(value);
          },
          reject,
        );
      });
    }
  }
  (globalThis as any).Promise = CountingPromise;
  let promise: Promise<unknown>;
  try {
    promise = run();
  } finally {
    // Restore synchronously: only the `new Promise(...)` created while
    // `run()` executes synchronously is instrumented.
    (globalThis as any).Promise = Native;
  }
  return { promise, counts: () => counts.slice() };
}

beforeEach(() => {
  h.reset();
  __clearWebSearchCacheForTests();
});

describe("web-search 超时显式 settle", () => {
  it("fetchPageText: destroy() 不产生 error 时，超时回调依然 settle 为 ''", async () => {
    h.state.destroyEmitsError = false;
    const promise = fetchPageText("https://example.test/page", { timeoutMs: 5_000 });
    await flush(); // SSRF pre-check resolves before the socket is created
    expect(h.state.timeoutCbs).toHaveLength(1);

    fireAllTimeouts();

    await expect(promise).resolves.toBe("");
    expect(h.state.destroyCalls).toBe(1);
  });

  it("fetchPageText: 超时与后续 error 事件并存时只 settle 一次", async () => {
    const { promise, counts } = withResolveCounts(() =>
      fetchPageText("https://example.test/page", { timeoutMs: 5_000 }),
    );
    await flush();
    fireAllTimeouts();
    // Simulate destroy()'s error event plus an extra late error: both call
    // done(null) again but must be swallowed by the settled guard.
    for (const fn of h.state.handlers["error"] ?? []) fn(new Error("late error"));
    for (const fn of h.state.handlers["error"] ?? []) fn(new Error("even later"));

    await expect(promise).resolves.toBe("");
    expect(counts()).toEqual([1]);
    expect(h.state.destroyCalls).toBe(1);
  });

  it("searchWeb: 全部引擎并行发起，超时后静默 settle 为 []", async () => {
    h.state.destroyEmitsError = false;
    const promise = searchWeb("anything", { timeoutMs: 5_000 });

    await flush();
    // All registered engines are fired in parallel within the one budget.
    expect(h.state.requests).toBe(2);
    fireAllTimeouts();

    await expect(promise).resolves.toEqual([]);
  });

  it("searchWeb: 超时与 error 事件并存时每个引擎只 settle 一次，整体回退为 []", async () => {
    const { promise, counts } = withResolveCounts(() => searchWeb("anything", { timeoutMs: 5_000 }));

    await flush();
    fireAllTimeouts();
    for (const fn of h.state.handlers["error"] ?? []) fn(new Error("late error"));
    for (const fn of h.state.handlers["error"] ?? []) fn(new Error("even later"));

    await expect(promise).resolves.toEqual([]);
    // Whatever promises the parallel fan-out creates, each settles once —
    // a late duplicate resolve would show up as a count > 1.
    expect(counts().length).toBeGreaterThan(0);
    expect(counts().every((count) => count === 1)).toBe(true);
  });
});
