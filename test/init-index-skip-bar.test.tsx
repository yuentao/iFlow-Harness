// @vitest-environment jsdom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { InitIndexCard } from "../webview/src/components/InitIndexCard";
import type { StoreMock } from "./helpers/store-mock";

/**
 * `/init` 统一卡片：进行中 / 跳过 / 完成 / 失败各阶段必须收进同一张卡片，
 * 且任何阶段都没有「最小化到后台」按钮。这里用真实的 host-message-bus 投递
 * initIndexProgress，并往 store 注入宿主状态行（systemKind=init-index），断言
 * 卡片的标题、进度条、计数摘要与各终态呈现。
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
  storeMock.current.store.state!.blocks = [];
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
    root.render(<InitIndexCard />);
  });
}

function post(msg: { type: string; [k: string]: unknown }): void {
  act(() => {
    window.dispatchEvent(new MessageEvent("message", { data: msg }));
  });
}

/** 注入宿主阶段状态行；默认 4 批、running。 */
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

/** 宿主通过 blockPatch 下发的 init-index 状态行。 */
function setStatus(text: string): void {
  storeMock.current.store.state!.blocks = [
    { kind: "text", id: `init-status-${text.length}`, text, system: true, systemKind: "init-index" },
  ];
}

const card = (): Element | null => container.querySelector('[data-testid="init-index-card"]');
const bar = (): Element | null => container.querySelector('[role="progressbar"]');

describe("initIndexProgress 统一卡片渲染", () => {
  it("进行中：标题、单条进度条与 completed/total 同处一张卡片，单调前进", async () => {
    await render();
    expect(card()).toBeNull();

    post(progress());
    expect(card()).not.toBeNull();
    expect(container.textContent).toContain("项目初始化");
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

  it("达到阈值也不出现跳过/最小化按钮：canSkip 只作 wire 兼容，不产生任何回包", async () => {
    await render();
    post(progress({ completed: 2 }));
    expect(container.querySelector("button")).toBeNull();
    expect(bar()).not.toBeNull();

    post(progress({ completed: 2, canSkip: true }));
    expect(container.querySelector("button")).toBeNull();
    expect(bar()).not.toBeNull();
    expect(container.textContent).toContain("50% 2/4");
    expect(storeMock.current.actions.send).not.toHaveBeenCalled();
  });

  it("完成态：同一张卡片显示完成文案与模块计数摘要，进度条收起", async () => {
    await render();
    post(progress({ completed: 2, canSkip: true }));
    expect(bar()).not.toBeNull();

    setStatus("项目索引完成，共 562 个模块");
    post(progress({ active: false, status: "success", completed: 4, canSkip: false }));
    expect(card()).not.toBeNull();
    expect(container.textContent).toContain("项目初始化");
    expect(container.textContent).toContain("项目索引完成");
    expect(container.textContent).toContain("562 个模块");
    // 计数只由 chip 呈现一次，正文不再重复同一个数字。
    expect(container.textContent?.match(/562/g)).toHaveLength(1);
    expect(bar()).toBeNull();
    expect(container.querySelector("button")).toBeNull();

    // 新一轮索引重新出现进度条与标题，不残留上一轮计数。
    setStatus("正在生成项目索引…");
    post(progress({ completed: 1 }));
    expect(bar()).not.toBeNull();
    expect(container.textContent).toContain("1/4");
  });

  it("跳过态：卡片说明后台继续完成，不渲染进度条和任何按钮", async () => {
    await render();
    post(progress({ completed: 2, canSkip: true }));
    expect(bar()).not.toBeNull();
    expect(container.querySelector("button")).toBeNull();

    setStatus("已跳过等待，索引将在后台继续完成");
    post(progress({ skipped: true, completed: 2 }));
    expect(card()).not.toBeNull();
    expect(container.textContent).toContain("已跳过等待，索引将在后台继续完成");
    expect(bar()).toBeNull();
    expect(container.querySelector("button")).toBeNull();
  });

  it("失败态：卡片显示失败文案与计数，不渲染进度条和任何按钮", async () => {
    await render();
    post(progress({ completed: 2, canSkip: true }));
    expect(bar()).not.toBeNull();

    setStatus("项目索引生成失败（不影响 /init）：boom");
    post(progress({ status: "failed", completed: 2, canSkip: false }));
    expect(card()).not.toBeNull();
    expect(bar()).toBeNull();
    expect(container.querySelector("button")).toBeNull();
    expect(container.textContent).toContain("项目索引生成失败（不影响 /init）");
    expect(container.textContent).toContain("2/4");
  });

  it("CLI 退出投影的 failed 终态：显示失败态，进度条与按钮都消失", async () => {
    await render();
    post(progress({ completed: 1 }));
    expect(bar()).not.toBeNull();

    // 宿主在 CLI 进程退出时复用既有 wire 形状推送 active=false + failed。
    post(progress({ active: false, status: "failed", completed: 1 }));
    expect(card()).not.toBeNull();
    expect(bar()).toBeNull();
    expect(container.querySelector("button")).toBeNull();
    expect(container.textContent).toContain("项目索引生成失败（不影响 /init）");
  });
});
