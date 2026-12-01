// @vitest-environment jsdom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { InitIndexCard } from "../webview/src/components/InitIndexCard";
import type { StoreMock } from "./helpers/store-mock";

/**
 * 统一 init 卡片的生命周期：完成态短暂停留后自动消失、失败态常驻、
 * 新一轮与新会话才重新出现。用真实 host-message-bus 投递 initIndexProgress。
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
  storeMock.current.store.promptSeq = 0;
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
  it("完成态短暂停留后自动消失，新一轮初始化重新出现", async () => {
    vi.useFakeTimers();
    await render();
    post(progress());
    setStatus("项目索引完成，共 562 个模块");
    post(progress({ active: false, status: "success", completed: 4 }));
    expect(card()).not.toBeNull();

    await act(async () => {
      vi.advanceTimersByTime(3_999);
    });
    expect(card()).not.toBeNull();
    await act(async () => {
      vi.advanceTimersByTime(1);
    });
    expect(card()).toBeNull();

    // 同一完成消息重复投递不得让已收起的卡片复活。
    post(progress({ active: false, status: "success", completed: 4 }));
    expect(card()).toBeNull();

    // 新一轮（active/running）才让卡片重新出现。
    post(progress({ active: true, status: "running", completed: 0 }));
    expect(card()).not.toBeNull();
  });

  it("新会话且未跑 init 时不显示卡片", async () => {
    vi.useFakeTimers();
    await render();
    post(progress());
    setStatus("项目索引完成，共 562 个模块");
    post(progress({ active: false, status: "success", completed: 4 }));
    await act(async () => {
      vi.advanceTimersByTime(4_000);
    });
    expect(card()).toBeNull();

    // 切到没有 init 状态块的新会话：本地进度门与新会话一起重置。
    await act(async () => {
      storeMock.current.store.state!.sessionId = "s2";
      storeMock.current.store.state!.blocks = [];
      root.render(<InitIndexCard />);
    });
    expect(card()).toBeNull();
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
