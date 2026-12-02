// @vitest-environment jsdom
import { act, type ReactNode } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { App } from "../webview/src/App";
import { Composer } from "../webview/src/components/Composer";
import { handleUiMessage } from "../webview/src/store/handlers/ui";
import type { HandlerCtx } from "../webview/src/store/handlers/context";
import { initialSessionState, type SessionState } from "../shared/messages";
import type { StoreMockState } from "./helpers/store-mock";

/**
 * `/init` 进行中的防呆：宿主 initIndexProgress 投影出 initIndexRunning=true
 * 时，新建会话 / 切换会话（按钮 + Alt+←/→/N）/ 发送消息（按钮 + 回车）
 * 必须全部禁用；结束后恢复。
 */
const mocked = vi.hoisted(() => ({
  send: vi.fn(),
  state: undefined as SessionState | undefined,
  initIndexRunning: false,
}));

vi.mock("../webview/src/store", async () => {
  const { createStoreMock } = await import("./helpers/store-mock");
  const mock = createStoreMock();
  const live = () =>
    ({
      ...mock.store,
      state: mocked.state,
      initIndexRunning: mocked.initIndexRunning,
      send: mocked.send,
    }) as unknown as StoreMockState;
  const useChat = Object.assign(<T,>(selector: (s: ReturnType<typeof live>) => T): T => selector(live()), {
    getState: live,
  });
  return { ...mock, useChat, getState: live };
});

vi.mock("../webview/src/i18n", () => ({
  t: (s: string, ...args: Array<string | number>) => {
    let out = s;
    args.forEach((arg, i) => {
      out = out.replaceAll(`{${i}}`, String(arg));
    });
    return out;
  },
  modeDisplay: () => ({ label: "mode", desc: "" }),
}));

vi.mock("../webview/src/components/ui", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../webview/src/components/ui")>();
  return {
    ...actual,
    Dropdown: ({ trigger, children }: { trigger: (open: boolean) => ReactNode; children: ReactNode | ((close: () => void) => ReactNode) }) => (
      <>
        {trigger(false)}
        {typeof children === "function" ? children(() => {}) : children}
      </>
    ),
    fuzzyScore: () => 0,
  };
});

let root: Root;
let container: HTMLDivElement;

beforeEach(() => {
  globalThis.IS_REACT_ACT_ENVIRONMENT = true;
  class Observer {
    observe() {}
    unobserve() {}
    disconnect() {}
    takeRecords(): [] {
      return [];
    }
  }
  (globalThis as unknown as Record<string, unknown>).ResizeObserver = Observer;
  (globalThis as unknown as Record<string, unknown>).IntersectionObserver = Observer;
  mocked.send.mockReset();
  mocked.initIndexRunning = false;
  mocked.state = {
    ...initialSessionState(),
    status: "idle",
    sessions: [
      { id: "s1", label: "会话一", updatedAt: 1 },
      { id: "s2", label: "会话二", updatedAt: 2 },
    ],
    activeSessionId: "s1",
  };
  container = document.createElement("div");
  document.body.append(container);
  root = createRoot(container);
});

afterEach(() => {
  act(() => root.unmount());
  container.remove();
});

function key(keyValue: string, alt = true): void {
  act(() => {
    window.dispatchEvent(new KeyboardEvent("keydown", { key: keyValue, altKey: alt, bubbles: true }));
  });
}

function sentOfType(type: string): unknown[] {
  return mocked.send.mock.calls.map((call) => call[0]).filter((msg: { type?: string }) => msg?.type === type);
}

describe("init 进行中：顶栏新会话 / 会话切换防呆", () => {
  it("init 进行中禁用新会话按钮与会话切换入口，并忽略 Alt+N / Alt+← / Alt+→", () => {
    mocked.initIndexRunning = true;
    act(() => root.render(<App />));

    const newBtn = container.querySelector('button[aria-label="新会话"]') as HTMLButtonElement | null;
    expect(newBtn).not.toBeNull();
    expect(newBtn!.disabled).toBe(true);
    expect(newBtn!.title).toContain("项目初始化进行中");

    const switchBtn = container.querySelector('button[aria-haspopup="menu"]') as HTMLButtonElement | null;
    expect(switchBtn).not.toBeNull();
    expect(switchBtn!.disabled).toBe(true);

    // 顶栏给出明确的禁用原因，而不是一个没有任何说明的灰按钮。
    expect(container.textContent).toContain("正在初始化项目…");

    key("n");
    key("ArrowLeft");
    key("ArrowRight");
    expect(sentOfType("newSession")).toHaveLength(0);
    expect(sentOfType("loadSession")).toHaveLength(0);
  });

  it("init 结束后恢复新会话与快捷键", () => {
    mocked.initIndexRunning = false;
    act(() => root.render(<App />));

    const newBtn = container.querySelector('button[aria-label="新会话"]') as HTMLButtonElement | null;
    expect(newBtn!.disabled).toBe(false);
    const switchBtn = container.querySelector('button[aria-haspopup="menu"]') as HTMLButtonElement | null;
    expect(switchBtn!.disabled).toBe(false);

    key("n");
    expect(sentOfType("newSession")).toHaveLength(1);
  });
});

describe("init 进行中：发送消息防呆", () => {
  function type(text: string): void {
    const textarea = container.querySelector("textarea")!;
    act(() => {
      const setter = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, "value")!.set!;
      setter.call(textarea, text);
      textarea.dispatchEvent(new Event("input", { bubbles: true }));
    });
  }

  function pressEnter(): void {
    const textarea = container.querySelector("textarea")!;
    act(() => {
      textarea.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true, cancelable: true }));
    });
  }

  it("init 进行中发送按钮禁用，回车也不发 sendPrompt", () => {
    mocked.initIndexRunning = true;
    act(() => root.render(<Composer />));
    type("继续");

    const sendBtn = container.querySelector('button[title="发送 (Enter)"]') as HTMLButtonElement | null;
    expect(sendBtn).not.toBeNull();
    expect(sendBtn!.disabled).toBe(true);

    pressEnter();
    expect(sentOfType("sendPrompt")).toHaveLength(0);
  });

  it("init 结束后发送恢复", () => {
    mocked.initIndexRunning = false;
    act(() => root.render(<Composer />));
    type("继续");

    const sendBtn = container.querySelector('button[title="发送 (Enter)"]') as HTMLButtonElement | null;
    expect(sendBtn!.disabled).toBe(false);
    pressEnter();
    expect(sentOfType("sendPrompt")).toHaveLength(1);
  });
});

/**
 * 解锁只认真实终态信号；不引入任何基于时长的兜底。这里的四个 patch 分别对应
 * 索引成功、失败、宿主跳过（兼容旧宿主/其它入口）、CLI 进程退出投影。
 */
describe("initIndexProgress 终态信号 → initIndexRunning 解锁", () => {
  function ctx(running: boolean, set: ReturnType<typeof vi.fn>): HandlerCtx {
    return {
      get: () => ({ initIndexRunning: running }),
      set,
      clearPendingTimer: () => {},
      requestResync: () => {},
    } as unknown as HandlerCtx;
  }

  const base = {
    type: "initIndexProgress",
    active: true,
    canSkip: false,
    skipped: false,
    completed: 1,
    total: 4,
    status: "running",
  } as const;

  const terminals = [
    ["索引成功", { active: false, status: "success" }],
    ["索引失败", { active: true, status: "failed" }],
    ["宿主跳过（兼容）", { active: true, status: "running", skipped: true }],
    ["CLI 退出投影", { active: false, status: "failed" }],
  ] as const;

  for (const [label, patch] of terminals) {
    it(`${label}：立刻把 initIndexRunning 投影为 false`, () => {
      const set = vi.fn();
      const claimed = handleUiMessage(ctx(true, set), { ...base, ...patch } as never);
      expect(claimed).toBe(true);
      expect(set).toHaveBeenCalledWith({ initIndexRunning: false });
    });
  }

  it("running 且未跳过时维持锁定，不提前解锁", () => {
    const set = vi.fn();
    const claimed = handleUiMessage(ctx(true, set), { ...base } as never);
    expect(claimed).toBe(true);
    expect(set).not.toHaveBeenCalled();
  });
});
