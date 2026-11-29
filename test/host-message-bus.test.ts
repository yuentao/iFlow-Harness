// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { HostToWebview } from "../shared/messages";

type Bus = typeof import("../webview/src/host-message-bus");

const message: HostToWebview = { type: "toast", level: "info", message: "bus-isolation" };

/**
 * The bus keeps module-level state (subscriber map + a single window listener),
 * so every case gets a fresh module instance. Disposers are collected and run
 * in afterEach to detach that listener before the next case.
 */
describe("host-message-bus: subscriber failure isolation", () => {
  let bus: Bus;
  const disposers: Array<() => void> = [];

  beforeEach(async () => {
    vi.resetModules();
    bus = await import("../webview/src/host-message-bus");
    vi.spyOn(console, "error").mockImplementation(() => {});
  });

  afterEach(() => {
    for (const dispose of disposers.splice(0)) dispose();
    vi.restoreAllMocks();
  });

  const deliver = () => window.dispatchEvent(new MessageEvent("message", { data: message }));

  it("a throwing subscriber does not block the next one; both see the same message in order", () => {
    const calls: string[] = [];
    const first = vi.fn((_msg: HostToWebview) => {
      calls.push("first");
      throw new Error("boom");
    });
    const second = vi.fn((_msg: HostToWebview) => { calls.push("second"); });
    disposers.push(bus.subscribeHostMessage("toast", first));
    disposers.push(bus.subscribeHostMessage("toast", second));

    deliver();

    expect(calls).toEqual(["first", "second"]);
    expect(first).toHaveBeenCalledTimes(1);
    expect(first).toHaveBeenCalledWith(message);
    expect(second).toHaveBeenCalledTimes(1);
    expect(second).toHaveBeenCalledWith(message);
  });

  it("logs the failing message type and the thrown error via console.error", () => {
    const error = new Error("boom");
    disposers.push(bus.subscribeHostMessage("toast", () => { throw error; }));

    deliver();

    expect(console.error).toHaveBeenCalledTimes(1);
    expect(console.error).toHaveBeenCalledWith(expect.stringContaining("toast"), error);
  });

  it("does not call a subscriber after it unsubscribes", () => {
    const removed = vi.fn();
    const remaining = vi.fn();
    const dispose = bus.subscribeHostMessage("toast", removed);
    disposers.push(bus.subscribeHostMessage("toast", remaining));

    dispose();
    deliver();

    expect(removed).not.toHaveBeenCalled();
    expect(remaining).toHaveBeenCalledTimes(1);
    expect(remaining).toHaveBeenCalledWith(message);
  });
});
