// @vitest-environment jsdom
/**
 * 空状态常驻「自动注入卡」：宿主在会话开始前预采集的真实数据
 * （preInjectedContext）应显示在欢迎屏底注下方，静态展示全部明细，
 * 按类别分组、单行结构（左侧可点击文件名 + 右侧字符数）。
 * 不再渲染第二行具体路径；有 path 的文件名走 kit Button，点击经 openLocation
 * 消息请宿主在编辑器打开；无 path 的条目渲染为不可点击文本。
 * 不得有展开/收起，也不得有与分组标题重复的头部类别 chips；
 * 文件名必须是 item.path 的 basename，不能再渲染宿主的「记忆（path）」；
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
const OPEN_KEY = "打开自动注入文件：{0}";
const NEW_KEYS = [CARD_TITLE, "会话开始前自动提供给模型的内容", "≈ {0} tokens", "{0} 字符", OPEN_KEY];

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

function sentMessages() {
  return (store.current.send as ReturnType<typeof vi.fn>).mock.calls.map((args) => args[0]);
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

/** 行首控件：有 path 时是 kit Button（可点击），否则是 span。 */
function rowControl(row: HTMLElement): HTMLElement {
  return row.children[0] as HTMLElement;
}

function rowName(row: HTMLElement): string {
  return rowControl(row).textContent?.trim() ?? "";
}

function rowChars(row: HTMLElement): string {
  return (row.children[1] as HTMLElement)?.textContent?.trim() ?? "";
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
    // 卡片本身不是折叠容器，没有 aria-expanded / collapse-wrap；文件名按钮
    // （本例有 path）是唯一合法的 button，不再有折叠开关。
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

    // 明细始终可见：无需点击即可读到每一项的 name / 字符数。
    expect(card!.textContent).toContain("AGENTS.md");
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

  it("每项单行：basename 可点击、字符数右对齐，不再有第二行路径", () => {
    render(screenshotState());
    const card = summaryCard()!;
    const rows = itemRows(card);
    expect(rows.map(rowName)).toEqual(["AGENTS.md", "memories.md", "AGENTS.md", "memories.md"]);
    for (const name of rows.map(rowName)) expect(name).not.toContain("记忆（");

    for (const row of rows) {
      // 单行：行容器左右分栏，不再是 flex-col 两行结构。
      expect(row.className).toContain("items-center");
      expect(row.className).toContain("justify-between");
      expect(row.className).not.toContain("flex-col");
      expect(row.children.length).toBe(2);
      const control = rowControl(row);
      expect(control.tagName).toBe("BUTTON");
      expect(control.className).toContain("min-w-0");
      const charSpan = row.children[1] as HTMLElement;
      expect(charSpan.className).toContain("font-mono");
      expect(charSpan.className).toContain("tabular-nums");
      expect(charSpan.className).toContain("shrink-0");
      const nameSpan = control.lastElementChild as HTMLElement;
      expect(nameSpan.className).toContain("truncate");
    }
    // 卡片全文里不再出现任何具体路径（用户明确要求删除第二行）。
    const text = card.textContent ?? "";
    expect(text).not.toContain("~/.iflow/AGENTS.md");
    expect(text).not.toContain("~/.iflow/memories.md");
    expect(text).not.toContain("…/iflow-harness/AGENTS.md");
    expect(text).not.toContain("…/iflow-harness/.iflow/memories.md");
  });

  it("完整路径保留在按钮 title，aria-label 走 t()", () => {
    render(screenshotState());
    const card = summaryCard()!;
    const rows = itemRows(card);
    const control = rowControl(rows[0]!) as HTMLButtonElement;
    expect(control.title).toBe("C:\\Users\\me\\.iflow\\AGENTS.md");
    expect(control.getAttribute("aria-label")).toBe("打开自动注入文件：AGENTS.md");
    expect((rowControl(rows[2]!) as HTMLButtonElement).title).toBe("j:\\git\\iflow-harness\\AGENTS.md");
  });

  it("点击文件名经 openLocation 消息请宿主打开对应文件", () => {
    render(screenshotState());
    const card = summaryCard()!;
    const rows = itemRows(card);
    act(() => (rowControl(rows[0]!) as HTMLButtonElement).click());
    act(() => (rowControl(rows[2]!) as HTMLButtonElement).click());
    expect(sentMessages()).toEqual([
      { type: "openLocation", path: "C:\\Users\\me\\.iflow\\AGENTS.md" },
      { type: "openLocation", path: "j:\\git\\iflow-harness\\AGENTS.md" },
    ]);
  });

  it("无 path 的条目不可点击（含仅有 from 的知识条目）", () => {
    render(preStateMulti());
    const card = summaryCard()!;
    const rows = itemRows(card);
    // system / 两条 memory / knowledge（只有 from）都无 path → span；
    // 只有 context-file（path=/w/AGENTS.md）是 button。
    const tags = rows.map((row) => rowControl(row).tagName);
    expect(tags).toEqual(["SPAN", "SPAN", "SPAN", "BUTTON", "SPAN"]);
    // 点不可点击项不发任何消息。
    act(() => (rowControl(rows[0]!) as HTMLElement).click());
    expect(sentMessages()).toEqual([]);
    // 有 path 的可点击项仍走 openLocation。
    act(() => (rowControl(rows[3]!) as HTMLButtonElement).click());
    expect(sentMessages()).toEqual([{ type: "openLocation", path: "/w/AGENTS.md" }]);
  });

  it("字符数、分组与组间留白保持正确，组头左右对齐", () => {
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
    expect(groups[0]!.textContent).toContain("全局记忆");
    expect(groups[0]!.textContent).toContain("2");
    expect(groups[1]!.textContent).toContain("项目记忆");
    // 组头左右分栏：类别名在左、数量在右。
    const groupHeader = groups[0]!.firstElementChild as HTMLElement;
    expect(groupHeader.className).toContain("justify-between");
    expect(groupHeader.className).toContain("text-ui-label");
    expect(groupHeader.lastElementChild!.className).toContain("text-muted-foreground");
    // 组间留白从 gap-3 提升到 gap-4（16px），分组区上方 pt-4。
    const list = card.querySelector("[data-kind]")!.parentElement!;
    expect(list.className).toContain("gap-4");
    expect(list.className).toContain("pt-4");
  });

  it("jsdom 真实渲染结构（脱敏片段，供人工核对排版）", () => {
    render(screenshotState());
    const card = summaryCard()!;
    const lines: string[] = [];
    lines.push(`CARD    class="${card.className}"`);
    const header = card.firstElementChild as HTMLElement;
    lines.push(`HEADER  ${header.textContent?.trim()}  class="${header.className}"`);
    const desc = card.querySelector("p")!;
    lines.push(`DESC    ${desc.textContent?.trim()}  class="${desc.className}"`);
    const groupsWrap = card.querySelector("[data-kind]")!.parentElement!;
    lines.push(`GROUPS  class="${groupsWrap.className}"`);
    for (const group of card.querySelectorAll<HTMLElement>("[data-kind]")) {
      lines.push(
        `GROUP   ${group.getAttribute("data-kind")} | ${(group.firstElementChild as HTMLElement).textContent?.trim()}  class="${group.className}"`,
      );
      const list = group.lastElementChild as HTMLElement;
      lines.push(`  LIST  class="${list.className}"`);
      for (const row of list.children) {
        const r = row as HTMLElement;
        lines.push(
          `  ITEM  ${rowName(r)} | ${rowChars(r)} | ${rowControl(r).tagName}  class="${r.className}"`,
        );
      }
    }
    const skeleton = lines.join("\n");
    // 打印到测试输出：这是 jsdom 实际渲染后的 DOM，而不是源码片段。
    console.log(`\n--- 自动注入卡渲染骨架 ---\n${skeleton}\n--------------------------`);
    expect(skeleton).toContain("HEADER  自动注入≈ 11,889 tokens");
    expect(skeleton).toContain("GROUP   memory | 全局记忆2");
    expect(skeleton).toContain("ITEM  AGENTS.md | 1108 字符 | BUTTON");
    expect(skeleton).toContain("ITEM  AGENTS.md | 24516 字符 | BUTTON");
    expect(skeleton).not.toContain("~/.iflow/");
  });

  it("视觉舒展度：卡片放宽到 320–512px、内边距 16/20px、正文 text-sm、行高/组距到位", () => {
    render(screenshotState());
    const card = summaryCard()!;
    // 宽度：撑满父列、至少 320px(min-w-80)、上限 512px(max-w-lg)，不再 w-fit 收缩。
    expect(card.className).toContain("w-full");
    expect(card.className).toContain("min-w-80");
    expect(card.className).toContain("max-w-lg");
    expect(card.className).not.toContain("w-fit");
    // 内边距 16–20px + 卡片阴影 token，沿用圆角/边框风格。
    expect(card.className).toContain("px-5");
    expect(card.className).toContain("py-4");
    expect(card.className).toContain("shadow-card");
    expect(card.className).toContain("rounded-lg");
    expect(card.className).toContain("border-border/60");
    // 正文项是 text-sm(14px) 而非 caption/micro；行高靠 py-1.5 撑到 32–40px。
    const rows = itemRows(card);
    const first = rows[0]!;
    expect(first.className).toContain("text-ui-body");
    expect(first.className).toContain("py-1.5");
    const nameControl = rowControl(first);
    expect(nameControl.tagName).toBe("BUTTON");
    const nameSpan = nameControl.lastElementChild as HTMLElement;
    expect(nameSpan.className).toContain("text-ui-body");
    expect(nameSpan.className).toContain("text-foreground");
    expect(nameSpan.className).toContain("truncate");
    expect(nameControl.firstElementChild!.getAttribute("class") ?? "").toContain("size-4");
    // 字符数与说明是 muted 小字(text-xs)，不再当正文用。
    const chars = first.children[1] as HTMLElement;
    expect(chars.className).toContain("text-ui-caption");
    expect(chars.className).toContain("text-muted-foreground");
    const desc = card.querySelector("p")!;
    expect(desc.className).toContain("text-ui-caption");
    expect(desc.className).toContain("leading-normal");
    // 头部标题 text-sm medium；图标放大到 16px。
    const header = card.firstElementChild as HTMLElement;
    expect(header.className).toContain("text-ui-body");
    expect((header.firstElementChild as HTMLElement).className).toContain("font-medium");
    expect(header.querySelector("svg")!.getAttribute("class") ?? "").toContain("size-4");
    // 分组容器组距 16px（gap-4/pt-4），组内项距 4px（gap-1）。
    const groupsWrap = card.querySelector("[data-kind]")!.parentElement!;
    expect(groupsWrap.className).toContain("gap-4");
    expect(groupsWrap.className).toContain("pt-4");
    const group = card.querySelector("[data-kind]")!;
    expect(group.className).toContain("gap-1");
    expect((group.lastElementChild as HTMLElement).className).toContain("gap-1");
  });

  it("父容器 .empty-state 已放宽，避免把卡片宽度锁死在 340px", () => {
    const css = readFileSync(path.resolve(__dirname, "..", "webview", "src", "styles.css"), "utf8");
    const start = css.indexOf(".empty-state {");
    expect(start).toBeGreaterThan(-1);
    const block = css.slice(start, css.indexOf("}", start));
    expect(block).toContain("max-width: 32rem");
    expect(block).not.toContain("max-width: 340px");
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
    expect(groups[0]!.textContent).toContain("系统提示词");
    expect(groups[1]!.textContent).toContain("全局记忆");
    expect(groups[2]!.textContent).toContain("项目记忆");
    expect(groups[3]!.textContent).toContain("项目知识库");
    // 两条 memory 都归在同一组里；无 path 时文件名回退到 label。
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

  it("新文案已登记在 l10n 单一源", () => {
    const source = JSON.parse(
      readFileSync(path.resolve(__dirname, "..", "l10n", "source.en.json"), "utf8"),
    ) as Record<string, string>;
    for (const key of NEW_KEYS) expect(source[key]).toBeTruthy();
  });
});