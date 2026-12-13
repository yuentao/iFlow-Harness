// @vitest-environment jsdom
/**
 * 空状态常驻「自动注入摘要行」：宿主在会话开始前预采集的真实数据
 * （preInjectedContext）应显示在欢迎屏底注下方，默认完全展开、逐项展示
 * label / path / 字符数。不得复用消息流 InjectedChipRow 的隐藏测宽克隆 / +N
 * 溢出逻辑（会在胶囊里留下窄半圆残片）；字段为空时不渲染；消息流已有的
 * InjectedContextCard 不受影响。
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

const SUMMARY_TITLE = "会话开始前自动注入的内容概览";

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

function summaryToggle(): HTMLButtonElement | null {
  return container.querySelector<HTMLButtonElement>(`button[title="${SUMMARY_TITLE}"]`);
}

function summaryRoot(): HTMLElement | null {
  return summaryToggle()?.parentElement ?? null;
}

function preState(): SessionState {
  const state = initialSessionState();
  state.status = "idle";
  // 预采集（磁盘回退）不生成「系统提示词」占位条目——占位文本既不是模型
  // 真正看到的成本，也不该进摘要行的 ≈tokens。
  state.preInjectedContext = shapePreInjectedContext([
    {
      kind: "context-file",
      label: "AGENTS.md",
      path: "/w/AGENTS.md",
      content: "# rules\nline two",
    },
  ]) ?? undefined;
  return state;
}

function preStateMulti(): SessionState {
  const state = initialSessionState();
  state.status = "idle";
  state.preInjectedContext = shapePreInjectedContext([
    { kind: "system", label: "系统提示词", content: "sys" },
    { kind: "memory", label: "全局记忆", content: "mem" },
    { kind: "context-file", label: "AGENTS.md", path: "/w/AGENTS.md", content: "rules" },
    { kind: "knowledge", label: "知识条目", from: "/w/docs/k.md", content: "kb" },
  ]) ?? undefined;
  // 复现用户截图里的千分位 token 数。
  state.preInjectedContext!.tokens = 11865;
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
  it("首次渲染即完全展开，逐项 label/path/字符数直接可见（无需点击）", () => {
    const state = preState();
    render(state);
    // 空状态 blocks 仍为 0，摘要行不进 blocks。
    expect(state.blocks.length).toBe(0);
    expect(container.querySelector(".empty-state")).toBeTruthy();

    const toggle = summaryToggle();
    expect(toggle).toBeTruthy();
    expect(toggle!.getAttribute("aria-expanded")).toBe("true");
    const text = toggle!.textContent ?? "";
    expect(text).toContain("自动注入");
    // 预采集不产出系统提示词占位条目，摘要里不应出现该 chip。
    expect(text).not.toContain("系统提示词");
    expect(text).toContain("项目记忆");
    expect(text).toContain("tokens");
    // 底注仍在摘要行之前。
    expect(container.textContent).toContain("输入 / 查看命令 · @ 引用文件");

    // 明细默认可见：无需点击即可读到每一项的 label / path / 字符数。
    const detail = summaryRoot()!.querySelector(".collapse-inner")!;
    expect(detail.textContent).toContain("AGENTS.md");
    expect(detail.textContent).toContain("/w/AGENTS.md");
    expect(detail.textContent).toContain(`${"# rules\nline two".length} 字符`);
    expect(summaryRoot()!.querySelector('.collapse-wrap[data-open="true"]')).toBeTruthy();
  });

  it("不复用隐藏测宽克隆 / +N 溢出指示器：胶囊里没有残片节点", () => {
    render(preStateMulti());
    const summary = summaryRoot()!;
    // 旧实现复用 InjectedChipRow：一个 aria-hidden + absolute + opacity-0 的
    // 隐藏测宽克隆里重复渲染全部 chip，且可见行 overflow-hidden 会把 rounded-full
    // chip 裁成窄半圆残片。新实现两类节点都不应存在。
    expect(summary.querySelectorAll('[aria-hidden="true"] .chip-fade').length).toBe(0);
    expect(summary.querySelector(".overflow-hidden")).toBeNull();
    const plusChip = [...summary.querySelectorAll(".chip-fade")].find((el) => /^\+\d+$/.test(el.textContent ?? ""));
    expect(plusChip).toBeUndefined();
    // 类别 chip 仍各出现一次（无隐藏克隆导致的重复）。
    const chipTexts = [...summary.querySelectorAll(".chip-fade")].map((el) => el.textContent?.trim());
    expect(chipTexts).toEqual(["系统提示词", "全局记忆", "项目记忆 2", "项目知识库 1"]);
  });

  it("多个类别时 chips 可换行；tokens 为千分位 + tabular-nums", () => {
    render(preStateMulti());
    const summary = summaryRoot()!;
    const firstChip = summary.querySelector(".chip-fade")!;
    const chipWrap = firstChip.parentElement!;
    expect(chipWrap.className).toContain("flex-wrap");
    expect(chipWrap.className).toContain("gap-1.5");
    expect(summary.textContent).toContain("≈ 11,865 tokens");
    const tokenSpan = [...summary.querySelectorAll("span")].find((el) => el.textContent?.includes("11,865"))!;
    expect(tokenSpan.className).toContain("tabular-nums");
  });

  it("点击可收起，再点击恢复展开（首次渲染仍为展开）", () => {
    render(preState());
    const toggle = summaryToggle()!;
    expect(toggle.getAttribute("aria-expanded")).toBe("true");
    expect(summaryRoot()!.textContent).toContain("AGENTS.md");

    act(() => toggle.click());
    expect(toggle.getAttribute("aria-expanded")).toBe("false");
    expect(summaryRoot()!.textContent).not.toContain("/w/AGENTS.md");

    act(() => toggle.click());
    expect(toggle.getAttribute("aria-expanded")).toBe("true");
    expect(summaryRoot()!.textContent).toContain("/w/AGENTS.md");
  });

  it("preInjectedContext 为空 / undefined 时不渲染任何摘要", () => {
    render(initialSessionState());
    expect(summaryToggle()).toBeNull();
    expect(container.textContent).not.toContain("自动注入");
  });

  it("有消息流 block 时（非空状态）即使带着摘要字段也不渲染摘要行", () => {
    const state = preState();
    state.blocks = [{ kind: "text", id: "b-1", text: "已有对话" }];
    render(state);
    expect(summaryToggle()).toBeNull();
  });

  it("新增文案已登记在 l10n 单一源", () => {
    const source = JSON.parse(
      readFileSync(path.resolve(__dirname, "..", "l10n", "source.en.json"), "utf8"),
    ) as Record<string, string>;
    expect(source[SUMMARY_TITLE]).toBeTruthy();
  });
});
