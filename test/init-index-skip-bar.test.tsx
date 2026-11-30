// @vitest-environment jsdom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { InitIndexSkipBar } from "../webview/src/components/InitIndexSkipBar";
import type { StoreMock } from "./helpers/store-mock";

/**
 * Webview 侧单个索引进度条 + 「暂时跳过」按钮：阈值由宿主下发（canSkip），
 * webview 自身不计时。这里用真实的 host-message-bus window 监听投递
 * initIndexProgress，断言百分比、完成/失败态与按钮显隐回包。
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

/** 构造一条宿主进度消息；默认 4 批、running。 */
function progress(overrides: Record<string, unknown> = {}) {
  return {
    type: "initIndexProgress",
    active: true,
    canSkip: false,
    skipped: false,
    completed: 0,
    total: 4,
    status: "running",
    ...overrides,
  };
}

const bar = (): Element | null => container.querySelector('[role="progressbar"]');

describe("initIndexProgress 单个进度条渲染", () => {
  it("渲染百分比与 completed/total，全程只有一个进度条且随消息单调前进", async () => {
    await render();
    expect(bar()).toBeNull();

    post(progress());
    expect(bar()).not.toBeNull();
    expect(container.querySelectorAll('[role="progressbar"]')).toHaveLength(1);
    expect(bar()!.getAttribute("aria-valuenow")).toBe("0");
    expect(container.textContent).toContain("0/4");

    post(progress({ completed: 1 }));
    expect(container.textContent).toContain("25%");
    expect(container.textContent).toContain("1/4");
    expect(bar()!.getAttribute("aria-valuenow")).toBe("25");

    post(progress({ completed: 3 }));
    expect(container.textContent).toContain("75%");
    expect(container.textContent).toContain("3/4");
    expect(bar()!.getAttribute("aria-valuenow")).toBe("75");

    // total 尚未确定（首批未完成）时显示准备中，不出现 NaN/Infinity。
    post(progress({ total: 0, completed: 0 }));
    expect(container.textContent).toContain("生成中");
    expect(container.textContent).not.toContain("NaN");
  });

  it("满阈值后按钮与进度条共存；点击即回包并收起", async () => {
    await render();
    post(progress({ completed: 2 }));
    expect(container.querySelector("button")).toBeNull();
    expect(bar()).not.toBeNull();

    post(progress({ completed: 2, canSkip: true }));
    const button = container.querySelector("button");
    expect(button).not.toBeNull();
    expect(button!.textContent).toContain("暂时跳过");
    expect(bar()).not.toBeNull();
    expect(container.textContent).toContain("50% 2/4");

    await act(async () => {
      button!.click();
    });
    expect(storeMock.current.actions.send).toHaveBeenCalledTimes(1);
    expect(storeMock.current.actions.send).toHaveBeenCalledWith({ type: "initIndexSkip" });
    expect(container.querySelector("button")).toBeNull();
  });

  it("成功态收起整条，已跳过也收起；新一轮索引重新出现进度条", async () => {
    await render();
    post(progress({ completed: 4, canSkip: true }));
    expect(bar()).not.toBeNull();

    post(progress({ active: false, status: "success", completed: 4, canSkip: false }));
    expect(container.textContent).toBe("");

    post(progress({ skipped: true, completed: 2 }));
    expect(container.textContent).toBe("");

    post(progress({ completed: 1 }));
    expect(bar()).not.toBeNull();
    expect(container.textContent).toContain("25% 1/4");
  });

  it("失败态显示失败文案与计数，不渲染进度条和跳过按钮", async () => {
    await render();
    post(progress({ completed: 2, canSkip: true }));
    expect(bar()).not.toBeNull();
    expect(container.querySelector("button")).not.toBeNull();

    post(progress({ status: "failed", completed: 2, canSkip: false }));
    expect(bar()).toBeNull();
    expect(container.querySelector("button")).toBeNull();
    expect(container.textContent).toContain("项目索引生成失败");
    expect(container.textContent).toContain("2/4");
  });
});