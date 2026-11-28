// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { initialSessionState, type HostToWebview } from "../shared/messages";

type WireMessage = { type?: string; message?: string };

/**
 * Dev/browser preview drives createMockHost instead of the real VSCode host:
 * `vscode` is chosen at module load from the absence of `acquireVsCodeApi`.
 * These tests deliberately leave that global unset so the mock handlers and
 * the wire shapes they emit (snapshot / blockPatch / toast) are exercised.
 */
describe("createMockHost postMessage handlers (dev preview)", () => {
  beforeEach(() => {
    delete (globalThis as { acquireVsCodeApi?: unknown }).acquireVsCodeApi;
    // Give every case a fresh module instance (fresh mock host + debounce state).
    vi.resetModules();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  const wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));
  // jsdom environment startup dominates when vitest runs several files in
  // parallel; `vi.resetModules()` also re-evaluates the whole store graph.
  // The default 5s per-test budget flakes under that contention (509ms when
  // the file runs alone, >5s in the full targeted run), so give these
  // import-driven cases explicit headroom.
  const TEST_TIMEOUT_MS = 20_000;

  it("regenerate replies with a toast instead of the unhandled-message warn", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const seen: WireMessage[] = [];
    const onMessage = (event: MessageEvent) => { seen.push(event.data as WireMessage); };
    window.addEventListener("message", onMessage);

    const { useChat } = await import("../webview/src/store");
    useChat.getState().send({ type: "regenerate" });
    await wait(150);

    expect(warn).not.toHaveBeenCalled();
    expect(seen.some((m) => m.type === "toast" && m.message?.includes("重新生成"))).toBe(true);
    window.removeEventListener("message", onMessage);
  }, TEST_TIMEOUT_MS);

  it("editAndResend replies with a toast instead of the unhandled-message warn", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const seen: WireMessage[] = [];
    const onMessage = (event: MessageEvent) => { seen.push(event.data as WireMessage); };
    window.addEventListener("message", onMessage);

    const { useChat } = await import("../webview/src/store");
    useChat.getState().send({ type: "editAndResend", blockId: "block-1", text: "hello" });
    await wait(150);

    expect(warn).not.toHaveBeenCalled();
    expect(seen.some((m) => m.type === "toast" && m.message?.includes("编辑并重新发送"))).toBe(true);
    window.removeEventListener("message", onMessage);
  }, TEST_TIMEOUT_MS);

  it("openLocation is consumed with a log instead of the unhandled-message warn", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const info = vi.spyOn(console, "info").mockImplementation(() => {});

    const { useChat } = await import("../webview/src/store");
    useChat.getState().send({ type: "openLocation", path: "src/App.tsx", line: 12 });
    await wait(30);

    expect(warn).not.toHaveBeenCalled();
    expect(info).toHaveBeenCalledWith(expect.stringContaining("src/App.tsx"));
  }, TEST_TIMEOUT_MS);

  it("sendPrompt streams anchored blockPatches whose tail content/version/usage/approval land in the store", async () => {
    const { useChat } = await import("../webview/src/store");
    const seen: HostToWebview[] = [];
    const onMessage = (event: MessageEvent<HostToWebview>) => {
      seen.push(event.data);
      useChat.getState().applyHostMessage(event.data);
    };
    window.addEventListener("message", onMessage);
    try {
      useChat.getState().send({ type: "sendPrompt", text: "核验 parity" });
      await wait(650);

      const snapshots = seen.filter((m) => m.type === "snapshot");
      const patches = seen.filter((m) => m.type === "blockPatch");
      expect(snapshots.length).toBeGreaterThanOrEqual(1);
      expect(patches.length).toBeGreaterThanOrEqual(2);

      const anchor = snapshots[0]!;
      if (anchor.type !== "snapshot") throw new Error("unreachable");
      expect(typeof anchor.state.blockVersion).toBe("number");

      const first = patches[0]!;
      if (first.type !== "blockPatch") throw new Error("unreachable");
      expect(first.baseVersion).toBe(anchor.state.blockVersion);
      expect(first.tail.blockVersion).toBe(first.baseVersion + 1);
      expect(first.tail.status).toBe("streaming");
      expect(first.tailStart).toBeGreaterThanOrEqual(0);
      const tool1 = first.blocks[0];
      expect(tool1 && tool1.kind === "tool" && tool1.status).toBe("in_progress");
      expect(first.tail.usage?.outputTokens).toBeGreaterThan(anchor.state.usage?.outputTokens ?? 0);

      const second = patches[1]!;
      if (second.type !== "blockPatch") throw new Error("unreachable");
      expect(second.baseVersion).toBe(first.tail.blockVersion);
      expect(second.tail.blockVersion).toBe(second.baseVersion + 1);
      const tool2 = second.blocks[0];
      expect(tool2 && tool2.kind === "tool" && tool2.status).toBe("completed");
      expect(tool2 && tool2.kind === "tool" && tool2.output).toBe("1 个文件，12 行");
      expect(second.tail.pendingApproval).not.toBeNull();
      expect(second.tail.pendingQuestions).toBeDefined();

      // The webview actually consumed the wire: store state matches the tail.
      const state = useChat.getState().state!;
      expect(state.blockVersion).toBe(second.tail.blockVersion);
      expect(state.status).toBe("streaming");
      const tailBlock = state.blocks[state.blocks.length - 1];
      expect(tailBlock && tailBlock.kind === "tool" && tailBlock.status).toBe("completed");
      expect(state.pendingApproval).not.toBeNull();
    } finally {
      window.removeEventListener("message", onMessage);
    }
  }, TEST_TIMEOUT_MS);

  it("an unanchorable blockPatch is fully rejected and triggers a full-snapshot resync", async () => {
    const { useChat } = await import("../webview/src/store");
    const seen: HostToWebview[] = [];
    const onMessage = (event: MessageEvent<HostToWebview>) => {
      seen.push(event.data);
      useChat.getState().applyHostMessage(event.data);
    };
    window.addEventListener("message", onMessage);
    try {
      // Establish an explicit anchor (bypassing the mock host's own stamping).
      const base = initialSessionState();
      base.blockVersion = 7;
      base.status = "idle";
      window.dispatchEvent(new MessageEvent("message", {
        data: { type: "snapshot", state: base, locale: "zh-cn" },
      }));
      expect(useChat.getState().state!.blockVersion).toBe(7);
      const anchored = useChat.getState().state!;

      // MessageEvent dispatch is synchronous: the store rejects the mismatch
      // before any resync snapshot can arrive.
      window.dispatchEvent(new MessageEvent("message", {
        data: {
          type: "blockPatch",
          baseVersion: 999,
          tailStart: 0,
          blocks: [{ kind: "text", text: "STALE_SHOULD_NOT_APPLY" }],
          tail: { ...base, blockVersion: 8, status: "streaming" },
        },
      }));
      expect(useChat.getState().state).toBe(anchored);
      expect(useChat.getState().state!.blockVersion).toBe(7);
      expect(JSON.stringify(useChat.getState().state!.blocks)).not.toContain("STALE_SHOULD_NOT_APPLY");

      // The rejection asks the host for a full snapshot; the mock answers it.
      await wait(150);
      expect(seen.filter((m) => m.type === "snapshot").length).toBeGreaterThanOrEqual(2);
    } finally {
      window.removeEventListener("message", onMessage);
    }
  }, TEST_TIMEOUT_MS);

  it("mock toast ids are host-assigned and strictly increasing", async () => {
    const { useChat } = await import("../webview/src/store");
    const seen: HostToWebview[] = [];
    const onMessage = (event: MessageEvent<HostToWebview>) => { seen.push(event.data); };
    window.addEventListener("message", onMessage);
    try {
      // Different message kinds avoid the store's 400ms identical-send debounce.
      useChat.getState().send({ type: "regenerate" });
      await wait(120);
      useChat.getState().send({ type: "editAndResend", blockId: "block-1", text: "hello" });
      await wait(120);

      const toasts = seen.filter((m): m is Extract<HostToWebview, { type: "toast" }> => m.type === "toast");
      expect(toasts.length).toBeGreaterThanOrEqual(2);
      expect(typeof toasts[0]!.toastId).toBe("number");
      expect(toasts[1]!.toastId!).toBeGreaterThan(toasts[0]!.toastId!);
    } finally {
      window.removeEventListener("message", onMessage);
    }
  }, TEST_TIMEOUT_MS);
});