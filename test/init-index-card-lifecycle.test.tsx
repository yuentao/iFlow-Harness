// @vitest-environment jsdom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { InitIndexCard } from "../webview/src/components/InitIndexCard";
import type { StoreMock } from "./helpers/store-mock";

/**
 * 统一 init 卡片的生命周期：卡片是转录的一部分，完成态常驻、不再定时消失；
 * 失败态同样常驻。新会话按现有状态重置逻辑正常消失，新一轮 init 正常出现。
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
  storeMock.current.store.state!.sessionId = "s1";
  container = document.createElement("div");
  document.body.append(container);
  root = createRoot(container);
});

afterEach(() => {
  vi.useRealTimers();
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

function setStatus(text: string): void {
  storeMock.current.store.state!.blocks = [
    { kind: "text", id: `init-${text.length}`, text, system: true, systemKind: "init-index" },
  ];
}

const card = (): Element | null => container.querySelector('[data-testid="init-index-card"]');

describe("init 卡片生命周期", () => {
  it("完成态常驻显示：长时间等待、重复投递完成消息、新一轮输入都不让它消失", async () => {
    vi.useFakeTimers();
    await render();
    post(progress({ canSkip: true }));
    expect(card()).not.toBeNull();
    // 进行中（含 canSkip 阈值）也不渲染任何按钮，跳过门已彻底移除。
    expect(container.querySelector("button")).toBeNull();
    setStatus("项目索引完成，共 562 个模块");
    post(progress({ active: false, status: "success", completed: 4 }));
    expect(card()).not.toBeNull();
    expect(container.textContent).toContain("项目索引完成");

    // 不再有 4 秒定时器：无论等多久，完成的卡片仍留在转录里。
    await act(async () => {
      vi.advanceTimersByTime(30_000);
    });
    expect(card()).not.toBeNull();

    // 同一完成消息重复投递也不影响常驻。
    post(progress({ active: false, status: "success", completed: 4 }));
    expect(card()).not.toBeNull();

    // promptSeq 跃迁（用户开始下一轮对话）不再触发收起。
    storeMock.current.store.promptSeq = 5;
    await act(async () => {
      root.render(<InitIndexCard />);
    });
    expect(card()).not.toBeNull();
    expect(container.querySelector('[role="progressbar"]')).toBeNull();
    expect(container.querySelector("button")).toBeNull();
  });

  it("新会话且未跑 init 时不显示卡片；新一轮 init 正常出现", async () => {
    await render();
    post(progress());
    setStatus("项目索引完成，共 562 个模块");
    post(progress({ active: false, status: "success", completed: 4 }));
    expect(card()).not.toBeNull();

    // 切到没有 init 状态块的新会话：本地进度随会话一起重置（无本地跳过门）。
    await act(async () => {
      storeMock.current.store.state!.sessionId = "s2";
      storeMock.current.store.state!.blocks = [];
      root.render(<InitIndexCard />);
    });
    expect(card()).toBeNull();

    // 新一轮 init 的状态行与进度到达后，卡片按现有逻辑正常出现。
    setStatus("正在生成项目索引…");
    post(progress({ completed: 1 }));
    expect(card()).not.toBeNull();
    expect(container.textContent).toContain("1/4");
  });

  it("失败态常驻，不自动消失", async () => {
    vi.useFakeTimers();
    await render();
    post(progress());
    setStatus("项目索引生成失败（不影响 /init）：boom");
    post(progress({ status: "failed", active: true }));
    expect(card()).not.toBeNull();

    await act(async () => {
      vi.advanceTimersByTime(30_000);
    });
    expect(card()).not.toBeNull();
    expect(container.textContent).toContain("项目索引生成失败（不影响 /init）");
  });

  it("状态说明按到达顺序连成一条流，完成计数只出现一次", async () => {
    await render();
    post(progress());
    storeMock.current.store.state!.blocks = [
      { kind: "text", id: "i1", text: "正在生成项目索引…", system: true, systemKind: "init-index" },
      { kind: "text", id: "i2", text: "项目索引完成，共 562 个模块", system: true, systemKind: "init-index" },
      {
        kind: "text",
        id: "i3",
        text: "AGENTS.md 已存在。正在读取当前内容并分析项目以进行优化。",
        system: true,
        systemKind: "init-index",
      },
    ];
    post(progress({ active: false, status: "success", completed: 4 }));

    const text = container.textContent ?? "";
    expect(text.indexOf("正在生成项目索引")).toBeLessThan(text.indexOf("项目索引完成"));
    expect(text.indexOf("项目索引完成")).toBeLessThan(text.indexOf("AGENTS.md 已存在"));
    expect(text.match(/562/g)).toHaveLength(1);
  });
});