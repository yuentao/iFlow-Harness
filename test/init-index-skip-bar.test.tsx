// @vitest-environment jsdom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { InitIndexSkipBar } from "../webview/src/components/InitIndexSkipBar";
import type { StoreMock } from "./helpers/store-mock";

/**
 * Webview 侧「暂时跳过」按钮：阈值由宿主下发（canSkip），webview 自身不计时。
 * 这里用真实的 host-message-bus window 监听投递 initIndexProgress，断言按钮
 * 的显隐与点击回包；store 用共享的完整 mock 工厂，避免逐字段手写。
 */
const storeMock = vi.hoisted(() => ({ current: null as unknown as StoreMock }));

vi.mock("../webview/src/store", async () => {
  const { createStoreMock } = await import("./helpers/store-mock");
  const mock = createStoreMock();
  storeMock.current = mock;
  return mock;
});

let root: Root;
let container: HTMLDivElement;

beforeEach(() => {
  globalThis.IS_REACT_ACT_ENVIRONMENT = true;
  storeMock.current.actions.send.mockReset();
  container = document.createElement("div");
  document.body.append(container);
  root = createRoot(container);
});

afterEach(() => {
  act(() => root.unmount());
  container.remove();
});

async function render(): Promise<void> {
  await act(async () => {
    root.render(<InitIndexSkipBar />);
  });
}

function post(msg: { type: string; [k: string]: unknown }): void {
  act(() => {
    window.dispatchEvent(new MessageEvent("message", { data: msg }));
  });
}

describe("initIndexProgress 跳过按钮渲染", () => {
  it("未满阈值无按钮；可跳过后出现「暂时跳过」；点击即回包并消失", async () => {
    await render();
    expect(container.querySelector("button")).toBeNull();

    post({ type: "initIndexProgress", active: true, canSkip: false, skipped: false });
    expect(container.querySelector("button")).toBeNull();

    post({ type: "initIndexProgress", active: true, canSkip: true, skipped: false });
    const button = container.querySelector("button");
    expect(button).not.toBeNull();
    expect(button!.textContent).toContain("暂时跳过");

    await act(async () => {
      button!.click();
    });
    expect(storeMock.current.actions.send).toHaveBeenCalledTimes(1);
    expect(storeMock.current.actions.send).toHaveBeenCalledWith({ type: "initIndexSkip" });
    expect(container.querySelector("button")).toBeNull();
  });

  it("索引结束或已跳过时整条收起，新一轮索引可重新出现", async () => {
    await render();
    post({ type: "initIndexProgress", active: true, canSkip: true, skipped: false });
    expect(container.querySelector("button")).not.toBeNull();

    post({ type: "initIndexProgress", active: true, canSkip: false, skipped: true });
    expect(container.querySelector("button")).toBeNull();

    post({ type: "initIndexProgress", active: true, canSkip: true, skipped: false });
    expect(container.querySelector("button")).not.toBeNull();

    post({ type: "initIndexProgress", active: false, canSkip: false, skipped: false });
    expect(container.querySelector("button")).toBeNull();
  });
});
