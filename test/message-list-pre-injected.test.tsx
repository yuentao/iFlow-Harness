// @vitest-environment jsdom
/**
 * 空状态常驻「自动注入摘要行」：宿主在会话开始前预采集的真实数据
 * （preInjectedContext）应显示在欢迎屏底注下方，可展开查看每项 label/path/
 * 字符数；字段为空时不渲染，消息流里已有的 InjectedContextCard 不受影响。
 */
import { readFileSync } from "node:fs";
import path from "node:path";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { MessageList } from "../webview/src/components/MessageList";
import { initialSessionState, type SessionState } from "../shared/messages";
import { shapePreInjectedContext } from "../shared/session-state";

const store = vi.hoisted(() => ({ current: {} as Record<string, unknown> }));

vi.mock("../webview/src/store", () => ({
  useChat: Object.assign(
    (selector: (state: Record<string, unknown>) => unknown) => selector(store.current),
    { getState: () => store.current },
  ),
}));

vi.mock("../webview/src/i18n", () => ({
  t: (s: string, ...args: Array<string | number>) => {
    let out = s;
    args.forEach((arg, i) => {
      out = out.replaceAll(`{${i}}`, String(arg));
    });
    return out;
  },
}));

let root: Root;
let container: HTMLDivElement;

function render(state: SessionState): void {
  store.current = {
    state,
    toasts: [],
    send: vi.fn(),
    notify: vi.fn(),
    dismissToast: vi.fn(),
    setHeaderScrolled: vi.fn(),
    focusMode: false,
    promptSeq: 0,
    requestDraft: vi.fn(),
    requestMemoryDraft: vi.fn(),
  };
  act(() => root.render(<MessageList />));
}

function preState(): SessionState {
  const state = initialSessionState();
  state.status = "idle";
  state.preInjectedContext = shapePreInjectedContext([
    // 预采集（磁盘回退）不生成「系统提示词」占位条目——占位文本既不是模型
    // 真正看到的成本，也不该进摘要行的 ≈tokens。
    {
      kind: "context-file",
      label: "AGENTS.md",
      path: "/w/AGENTS.md",
      content: "# rules\nline two",
    },
  ]) ?? undefined;
  return state;
}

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
  Element.prototype.scrollTo = () => {};
  container = document.createElement("div");
  document.body.append(container);
  root = createRoot(container);
});

afterEach(() => {
  act(() => root.unmount());
  container.remove();
});

describe("空状态自动注入摘要行", () => {
  it("有真实数据时在底注下方渲染摘要行，并可展开查看逐项 label/path/字符数", () => {
    render(preState());
    const toggle = container.querySelector<HTMLButtonElement>(
      'button[title="会话开始前自动注入的内容概览"]',
    );
    expect(toggle).toBeTruthy();
    expect(toggle!.getAttribute("aria-expanded")).toBe("false");
    const text = toggle!.textContent ?? "";
    expect(text).toContain("自动注入");
    // 预采集不产出系统提示词占位条目，摘要里不应出现该 chip。
    expect(text).not.toContain("系统提示词");
    expect(text).toContain("项目记忆");
    expect(text).toContain("tokens");
    // 底注仍在摘要行之前。
    expect(container.textContent).toContain("输入 / 查看命令 · @ 引用文件");

    act(() => toggle!.click());
    expect(toggle!.getAttribute("aria-expanded")).toBe("true");
    const detail = container.textContent ?? "";
    expect(detail).toContain("AGENTS.md");
    expect(detail).toContain("/w/AGENTS.md");
    expect(detail).toContain(`${"# rules\nline two".length} 字符`);
  });

  it("preInjectedContext 为空 / undefined 时不渲染任何摘要", () => {
    render(initialSessionState());
    expect(container.querySelector('button[title="会话开始前自动注入的内容概览"]')).toBeNull();
    expect(container.textContent).not.toContain("自动注入");
  });

  it("有消息流 block 时（非空状态）即使带着摘要字段也不渲染摘要行", () => {
    const state = preState();
    state.blocks = [{ kind: "text", id: "b-1", text: "已有对话" }];
    render(state);
    expect(container.querySelector('button[title="会话开始前自动注入的内容概览"]')).toBeNull();
  });

  it("新增文案已登记在 l10n 单一源", () => {
    const source = JSON.parse(
      readFileSync(path.resolve(__dirname, "..", "l10n", "source.en.json"), "utf8"),
    ) as Record<string, string>;
    expect(source["会话开始前自动注入的内容概览"]).toBeTruthy();
  });
});
