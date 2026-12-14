// @vitest-environment jsdom
/**
 * 空状态常驻「自动注入卡」：宿主在会话开始前预采集的真实数据
 * （preInjectedContext）应显示在欢迎屏底注下方，静态展示全部明细，
 * 按类别分组、两行结构（文件名 + 字符数 / 友好路径）。
 * 不得有展开/收起，也不得有与分组标题重复的头部类别 chips；
 * 第一行必须是 item.path 的 basename，不能再渲染宿主的「记忆（path）」；
 * 路径统一正斜杠：全局 `~/`、项目 `…/`，且不含反斜杠。
 * 字段为空时不渲染；有 block 时不渲染。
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

const CARD_TITLE = "会话开始前自动注入的内容概览";
const NEW_KEYS = [CARD_TITLE, "会话开始前自动提供给模型的内容", "{0} · {1}", "≈ {0} tokens"];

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

function summaryCard(): HTMLElement | null {
  return container.querySelector<HTMLElement>(`[title="${CARD_TITLE}"]`);
}

/** 一个分组内的明细行（组容器的直接子节点）。 */
function itemRows(card: HTMLElement): HTMLElement[] {
  const rows: HTMLElement[] = [];
  for (const group of card.querySelectorAll<HTMLElement>("[data-kind]")) {
    const list = group.lastElementChild as HTMLElement;
    for (const row of list.children) rows.push(row as HTMLElement);
  }
  return rows;
}

function rowName(row: HTMLElement): string {
  const nameLine = row.children[0] as HTMLElement;
  const nameCluster = nameLine.children[0] as HTMLElement;
  return nameCluster.lastElementChild?.textContent?.trim() ?? "";
}

function rowChars(row: HTMLElement): string {
  const nameLine = row.children[0] as HTMLElement;
  return (nameLine.children[1] as HTMLElement)?.textContent?.trim() ?? "";
}

function rowPath(row: HTMLElement): HTMLElement | null {
  return (row.children[1] as HTMLElement) ?? null;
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
    { kind: "memory", label: "全局记忆 A", content: "m1" },
    { kind: "memory", label: "全局记忆 B", content: "m2" },
    { kind: "context-file", label: "AGENTS.md", path: "/w/AGENTS.md", content: "rules" },
    { kind: "knowledge", label: "知识条目", from: "/w/docs/k.md", content: "kb" },
  ]) ?? undefined;
  // 复现用户截图里的千分位 token 数。
  state.preInjectedContext!.tokens = 11865;
  return state;
}

/** 复刻用户截图里的四条真实数据（含 Windows 反斜杠路径）。 */
function screenshotState(): SessionState {
  const state = initialSessionState();
  state.status = "idle";
  state.preInjectedContext = shapePreInjectedContext([
    {
      kind: "memory",
      label: "记忆（~/.iflow/AGENTS.md）",
      path: "C:\\Users\\me\\.iflow\\AGENTS.md",
      content: "x".repeat(1108),
    },
    {
      kind: "memory",
      label: "记忆（~/.iflow/memories.md）",
      path: "C:\\Users\\me\\.iflow\\memories.md",
      content: "x".repeat(182),
    },
    {
      kind: "context-file",
      label: "AGENTS.md",
      path: "j:\\git\\iflow-harness\\AGENTS.md",
      content: "x".repeat(24516),
    },
    {
      kind: "context-file",
      label: "memories.md",
      path: "j:\\git\\iflow-harness\\.iflow\\memories.md",
      content: "x".repeat(1470),
    },
  ]) ?? undefined;
  state.preInjectedContext!.tokens = 11889;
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

describe("空状态自动注入卡", () => {
  it("静态展示头部摘要与全部明细，没有展开/收起交互", () => {
    const state = preState();
    render(state);
    // 空状态 blocks 仍为 0，卡片不进 blocks。
    expect(state.blocks.length).toBe(0);
    expect(container.querySelector(".empty-state")).toBeTruthy();

    const card = summaryCard();
    expect(card).toBeTruthy();
    // 卡片本身不是按钮，也没有折叠容器 / aria-expanded。
    expect(card!.querySelector("button")).toBeNull();
    expect(card!.querySelector(".collapse-wrap, .collapse-inner")).toBeNull();
    expect(card!.querySelector("[aria-expanded]")).toBeNull();
    const text = card!.textContent ?? "";
    expect(text).toContain("自动注入");
    // 头部不再有类别 chip；类别只在分组标题里出现一次。
    expect(card!.querySelector(".chip-fade")).toBeNull();
    expect(text).not.toContain("系统提示词");
    expect(text).toContain("项目记忆");
    expect(text).toContain("tokens");
    // 直白的说明行，首次看到的人能明白这是什么。
    expect(text).toContain("会话开始前自动提供给模型的内容");
    // 底注仍在卡片之前。
    expect(container.textContent).toContain("输入 / 查看命令 · @ 引用文件");

    // 明细始终可见：无需点击即可读到每一项的 name / path / 字符数。
    expect(card!.textContent).toContain("AGENTS.md");
    expect(card!.textContent).toContain("w/AGENTS.md");
    expect(card!.textContent).toContain(`${"# rules\nline two".length} 字符`);
  });

  it("头部没有类别 chips，tokens 右对齐且为千分位 + tabular-nums", () => {
    render(preStateMulti());
    const summary = summaryCard()!;
    // 旧实现头部有「系统提示词 / 全局记忆 / 项目记忆 2 / 项目知识库 1」四个
    // chip，与下方分组标题完全重复；新实现一个都不渲染。
    expect(summary.querySelectorAll(".chip-fade").length).toBe(0);
    expect(summary.textContent).toContain("≈ 11,865 tokens");
    const tokenSpan = [...summary.querySelectorAll("span")].find((el) =>
      el.textContent?.includes("11,865"),
    )!;
    expect(tokenSpan.className).toContain("font-mono");
    expect(tokenSpan.className).toContain("tabular-nums");
    expect(tokenSpan.className).toContain("shrink-0");
    // 头部一行左右分栏（左标题、右 tokens），不再是 items-center justify-center。
    const header = summary.firstElementChild as HTMLElement;
    expect(header.className).toContain("justify-between");
    expect(header.className).not.toContain("justify-center");
    // 说明文字在标题下方、左对齐。
    const desc = summary.querySelector("p")!;
    expect(desc.className).toContain("text-left");
  });

  it("第一行是 basename，不是宿主的「记忆（path）」；字符数不被长名称挤压", () => {
    render(screenshotState());
    const card = summaryCard()!;
    const rows = itemRows(card);
    expect(rows.map(rowName)).toEqual(["AGENTS.md", "memories.md", "AGENTS.md", "memories.md"]);
    for (const name of rows.map(rowName)) expect(name).not.toContain("记忆（");

    const nameLine = rows[0]!.children[0] as HTMLElement;
    expect(nameLine.className).toContain("justify-between");
    const nameCluster = nameLine.children[0] as HTMLElement;
    const nameSpan = nameCluster.lastElementChild as HTMLElement;
    expect(nameSpan.textContent?.trim()).toBe("AGENTS.md");
    expect(nameSpan.className).toContain("min-w-0");
    expect(nameSpan.className).toContain("truncate");
    const charSpan = [...nameLine.querySelectorAll("span")].find((el) =>
      el.textContent?.includes("字符"),
    )!;
    expect(charSpan.className).toContain("font-mono");
    expect(charSpan.className).toContain("tabular-nums");
    expect(charSpan.className).toContain("shrink-0");
  });

  it("路径统一正斜杠：全局压缩为 ~/，项目压缩为 …/，不含反斜杠", () => {
    render(screenshotState());
    const card = summaryCard()!;
    const paths = itemRows(card).map((row) => rowPath(row)!);
    expect(paths.every(Boolean)).toBe(true);
    expect(paths.map((el) => el.textContent)).toEqual([
      "~/.iflow/AGENTS.md",
      "~/.iflow/memories.md",
      "…/iflow-harness/AGENTS.md",
      "…/iflow-harness/.iflow/memories.md",
    ]);
    // title 仍保留宿主传来的完整路径（含原始反斜杠），不丢失信息。
    expect(paths[2]!.title).toBe("j:\\git\\iflow-harness\\AGENTS.md");
    for (const el of paths) {
      expect(el.textContent).not.toContain("\\");
      expect(el.className).toContain("truncate");
      expect(el.className).toContain("font-mono");
      expect(el.className).toContain("text-ui-micro");
    }
  });

  it("字符数、分组与组间留白保持正确", () => {
    render(screenshotState());
    const card = summaryCard()!;
    expect(itemRows(card).map(rowChars)).toEqual([
      "1108 字符",
      "182 字符",
      "24516 字符",
      "1470 字符",
    ]);
    const groups = [...card.querySelectorAll("[data-kind]")];
    expect(groups.map((g) => g.getAttribute("data-kind"))).toEqual(["memory", "context-file"]);
    expect(groups[0]!.textContent).toContain("全局记忆 · 2");
    expect(groups[1]!.textContent).toContain("项目记忆 · 2");
    // 组间留白从 gap-2 提升到 gap-3。
    const list = card.querySelector("[data-kind]")!.parentElement!;
    expect(list.className).toContain("gap-3");
  });

  it("jsdom 真实渲染结构（脱敏片段，供人工核对排版）", () => {
    render(screenshotState());
    const card = summaryCard()!;
    const lines: string[] = [];
    const header = card.firstElementChild as HTMLElement;
    lines.push(`HEADER  ${header.textContent?.trim()}`);
    lines.push(`DESC    ${card.querySelector("p")!.textContent?.trim()}`);
    for (const group of card.querySelectorAll<HTMLElement>("[data-kind]")) {
      lines.push(
        `GROUP   ${group.getAttribute("data-kind")} | ${(group.firstElementChild as HTMLElement).textContent?.trim()}`,
      );
      const list = group.lastElementChild as HTMLElement;
      for (const row of list.children) {
        const r = row as HTMLElement;
        const p = rowPath(r)!;
        lines.push(
          `  ITEM  ${rowName(r)} | ${rowChars(r)} | ${p.textContent} (title=${p.title})`,
        );
      }
    }
    const skeleton = lines.join("\n");
    // 打印到测试输出：这是 jsdom 实际渲染后的 DOM，而不是源码片段。
    console.log(`\n--- 自动注入卡渲染骨架 ---\n${skeleton}\n--------------------------`);
    expect(skeleton).toContain("HEADER  自动注入≈ 11,889 tokens");
    expect(skeleton).toContain("GROUP   memory | 全局记忆 · 2");
    expect(skeleton).toContain("ITEM  AGENTS.md | 1108 字符 | ~/.iflow/AGENTS.md");
    expect(skeleton).toContain("ITEM  AGENTS.md | 24516 字符 | …/iflow-harness/AGENTS.md");
  });

  it("按类别分组，组头显示类别名 + 数量，组内列出每一条", () => {
    render(preStateMulti());
    const card = summaryCard()!;
    const groups = [...card.querySelectorAll("[data-kind]")];
    expect(groups.map((g) => g.getAttribute("data-kind"))).toEqual([
      "system",
      "memory",
      "context-file",
      "knowledge",
    ]);
    expect(groups[0]!.textContent).toContain("系统提示词 · 1");
    expect(groups[1]!.textContent).toContain("全局记忆 · 2");
    expect(groups[2]!.textContent).toContain("项目记忆 · 1");
    expect(groups[3]!.textContent).toContain("项目知识库 · 1");
    // 两条 memory 都归在同一组里；无 path 时第一行回退到 label。
    expect(groups[1]!.textContent).toContain("全局记忆 A");
    expect(groups[1]!.textContent).toContain("全局记忆 B");
  });

  it("preInjectedContext 为空 / undefined 时不渲染任何摘要", () => {
    render(initialSessionState());
    expect(summaryCard()).toBeNull();
    expect(container.textContent).not.toContain("自动注入");
  });

  it("有消息流 block 时（非空状态）即使带着摘要字段也不渲染摘要行", () => {
    const state = preState();
    state.blocks = [{ kind: "text", id: "b-1", text: "已有对话" }];
    render(state);
    expect(summaryCard()).toBeNull();
  });

  it("新增文案已登记在 l10n 单一源", () => {
    const source = JSON.parse(
      readFileSync(path.resolve(__dirname, "..", "l10n", "source.en.json"), "utf8"),
    ) as Record<string, string>;
    for (const key of NEW_KEYS) expect(source[key]).toBeTruthy();
  });
});
