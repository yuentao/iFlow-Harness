// @vitest-environment jsdom
/**
 * 空状态常驻「自动注入卡」：宿主在会话开始前预采集的真实数据
 * （preInjectedContext）应显示在欢迎屏底注下方。方案 3 分组栏（次要层级）：
 * 无外框；头部一行 muted 小字（左 ✦ 自动注入、右 ≈ tokens）+ 更淡的 text-ui-micro 说明行；
 * 每个分组头是纯文字小标题（无背景条）；组内项紧凑单行（左可点击文件名、右精确 tokens）。
 * 无路径、无折叠、无头部 chips；文件名必须取 path 的 basename；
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
const NEW_KEYS = [CARD_TITLE, "会话开始前自动提供给模型的内容", "≈ {0} tokens", "{0} tokens", OPEN_KEY];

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

function rowTokens(row: HTMLElement): string {
  return (row.children[1] as HTMLElement)?.textContent?.trim() ?? "";
}

function preState(): SessionState {
  const state = initialSessionState();
  state.status = "idle";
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

describe("空状态自动注入卡（方案 3 分组栏）", () => {
  it("静态展示头部摘要与全部明细，没有展开/收起交互", () => {
    const state = preState();
    render(state);
    expect(state.blocks.length).toBe(0);
    expect(container.querySelector(".empty-state")).toBeTruthy();

    const card = summaryCard();
    expect(card).toBeTruthy();
    expect(card!.querySelector(".collapse-wrap, .collapse-inner")).toBeNull();
    expect(card!.querySelector("[aria-expanded]")).toBeNull();
    const text = card!.textContent ?? "";
    expect(text).toContain("自动注入");
    expect(card!.querySelector(".chip-fade")).toBeNull();
    expect(text).not.toContain("系统提示词");
    expect(text).toContain("项目记忆");
    expect(text).toContain("tokens");
    expect(text).toContain("会话开始前自动提供给模型的内容");
    expect(container.textContent).toContain("输入 / 查看命令 · @ 引用文件");

    // 明细始终可见：显示精确 tokens，不再显示字符数。
    expect(card!.textContent).toContain("AGENTS.md");
    const expected = state.preInjectedContext!.items[0]!.tokens;
    expect(card!.textContent).toContain(`${expected} tokens`);
    expect(card!.textContent).not.toContain("字符");
  });

  it("头部没有类别 chips，tokens 右对齐且为千分位 + tabular-nums", () => {
    const state = preStateMulti();
    render(state);
    const summary = summaryCard()!;
    expect(summary.querySelectorAll(".chip-fade").length).toBe(0);
    const total = state.preInjectedContext!.tokens.toLocaleString();
    expect(summary.textContent).toContain(`≈ ${total} tokens`);
    // 顶部总数 = 各项 tokens 之和。
    const sum = state.preInjectedContext!.items.reduce((acc, i) => acc + i.tokens, 0);
    expect(state.preInjectedContext!.tokens).toBe(sum);
    const header = summary.firstElementChild as HTMLElement;
    const tokenSpan = header.lastElementChild as HTMLElement;
    expect(tokenSpan.textContent).toContain(`≈ ${total} tokens`);
    expect(tokenSpan.className).toContain("text-ui-micro");
    expect(tokenSpan.className).toContain("text-muted-foreground");
    expect(tokenSpan.className).toContain("tabular-nums");
    expect(tokenSpan.className).toContain("shrink-0");
    expect(tokenSpan.className).not.toContain("font-mono");
    expect(header.className).toContain("justify-between");
    expect(header.className).not.toContain("justify-center");
    // 头部整体降级为 muted 小字，不再主题色/加粗。
    expect(header.className).toContain("text-ui-micro");
    expect(header.className).toContain("text-muted-foreground");
    expect(header.className).toContain("font-normal");
    expect(header.className).not.toContain("text-ui-body");
    // 说明文字在标题下方、左对齐、text-ui-micro，且比标题更淡（/80）。
    const desc = summary.querySelector("p")!;
    expect(desc.className).toContain("text-left");
    expect(desc.className).toContain("text-ui-micro");
    expect(desc.className).toContain("text-muted-foreground/80");
  });

  it("每项单行：basename 可点击、tokens 右对齐，不再有第二行路径", () => {
    const state = screenshotState();
    render(state);
    const card = summaryCard()!;
    const rows = itemRows(card);
    expect(rows.map(rowName)).toEqual(["AGENTS.md", "memories.md", "AGENTS.md", "memories.md"]);
    for (const name of rows.map(rowName)) expect(name).not.toContain("记忆（");
    expect(rows.map(rowTokens)).toEqual(
      state.preInjectedContext!.items.map((i) => `${i.tokens} tokens`),
    );
    for (const row of rows) {
      expect(row.className).toContain("items-center");
      expect(row.className).toContain("justify-between");
      expect(row.className).not.toContain("flex-col");
      expect(row.className).toContain("px-3");
      expect(row.className).toContain("py-1.5");
      expect(row.className).toContain("text-ui-caption");
      expect(row.className).not.toContain("text-ui-body");
      expect(row.children.length).toBe(2);
      const control = rowControl(row);
      expect(control.tagName).toBe("BUTTON");
      expect(control.className).toContain("min-w-0");
      const tokenSpan = row.children[1] as HTMLElement;
      expect(tokenSpan.className).toContain("text-ui-micro");
      expect(tokenSpan.className).toContain("tabular-nums");
      expect(tokenSpan.className).toContain("shrink-0");
      expect(tokenSpan.className).toContain("text-muted-foreground");
      expect(tokenSpan.className).not.toContain("font-mono");
      const nameSpan = control.lastElementChild as HTMLElement;
      expect(nameSpan.className).toContain("truncate");
      expect(nameSpan.className).toContain("text-muted-foreground");
      expect(nameSpan.className).toContain("hover:text-foreground");
    }
    const text = card.textContent ?? "";
    expect(text).not.toContain("~/.iflow/AGENTS.md");
    expect(text).not.toContain("~/.iflow/memories.md");
    expect(text).not.toContain("…/iflow-harness/AGENTS.md");
    expect(text).not.toContain("…/iflow-harness/.iflow/memories.md");
    expect(text).not.toContain("字符");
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
    const tags = rows.map((row) => rowControl(row).tagName);
    expect(tags).toEqual(["SPAN", "SPAN", "SPAN", "BUTTON", "SPAN"]);
    act(() => (rowControl(rows[0]!) as HTMLElement).click());
    expect(sentMessages()).toEqual([]);
    act(() => (rowControl(rows[3]!) as HTMLButtonElement).click());
    expect(sentMessages()).toEqual([{ type: "openLocation", path: "/w/AGENTS.md" }]);
  });

  it("组头是纯文字小标题（无背景条），分组/组内间距与 tokens 单位正确", () => {
    const state = screenshotState();
    render(state);
    const card = summaryCard()!;
    const groups = [...card.querySelectorAll("[data-kind]")];
    expect(groups.map((g) => g.getAttribute("data-kind"))).toEqual(["memory", "context-file"]);
    expect(groups[0]!.textContent).toContain("全局记忆");
    expect(groups[0]!.textContent).toContain("2");
    expect(groups[1]!.textContent).toContain("项目记忆");
    const groupHeader = groups[0]!.firstElementChild as HTMLElement;
    for (const cls of [
      "flex",
      "items-center",
      "justify-between",
      "text-ui-micro",
      "text-muted-foreground",
      "font-medium",
    ]) {
      expect(groupHeader.className).toContain(cls);
    }
    // 退到次要层级：组头不再有背景条 / 圆角 / 边框 / 内边距。
    expect(groupHeader.className).not.toContain("bg-muted");
    expect(groupHeader.className).not.toContain("rounded");
    expect(groupHeader.className).not.toContain("border");
    expect(groupHeader.className).not.toContain("px-3");
    expect(groupHeader.className).not.toContain("py-1.5");
    expect(groupHeader.lastElementChild!.className).toContain("text-muted-foreground");
    // 组内项距 2px（gap-0.5），组间 16px（gap-4），不再是旧版的 border-t + pt-4。
    const group = groups[0]!;
    expect(group.className).toContain("gap-0.5");
    expect((group.lastElementChild as HTMLElement).className).toContain("gap-0.5");
    const list = group.parentElement!;
    expect(list.className).toContain("gap-4");
    expect(list.className).not.toContain("border-t");
    expect(list.className).not.toContain("pt-4");
    expect(itemRows(card).map(rowTokens)).toEqual(
      state.preInjectedContext!.items.map((i) => `${i.tokens} tokens`),
    );
  });

  it("jsdom 真实渲染结构（脱敏片段，供人工核对排版）", () => {
    const state = screenshotState();
    render(state);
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
      const gh = group.firstElementChild as HTMLElement;
      lines.push(
        `GROUP   ${group.getAttribute("data-kind")} | ${gh.textContent?.trim()}  class="${gh.className}"`,
      );
      const list = group.lastElementChild as HTMLElement;
      lines.push(`  LIST  class="${list.className}"`);
      for (const row of list.children) {
        const r = row as HTMLElement;
        lines.push(
          `  ITEM  ${rowName(r)} | ${rowTokens(r)} | ${rowControl(r).tagName}  class="${r.className}"`,
        );
      }
    }
    const skeleton = lines.join("\n");
    console.log(`\n--- 自动注入卡渲染骨架 ---\n${skeleton}\n--------------------------`);
    const total = state.preInjectedContext!.tokens.toLocaleString();
    const toks = state.preInjectedContext!.items.map((i) => i.tokens);
    expect(skeleton).toContain(`HEADER  自动注入≈ ${total} tokens`);
    expect(skeleton).toContain("GROUP   memory | 全局记忆2");
    expect(skeleton).toContain(`ITEM  AGENTS.md | ${toks[0]} tokens | BUTTON`);
    expect(skeleton).toContain(`ITEM  AGENTS.md | ${toks[2]} tokens | BUTTON`);
    // 真实 DOM 骨架证明已退到次要层级：组头无背景条、头部/组头 muted 小字、项为 caption。
    expect(skeleton).not.toContain("bg-muted/30");
    expect(skeleton).toMatch(/HEADER.*text-ui-micro.*text-muted-foreground/);
    expect(skeleton).toMatch(/GROUP.*text-ui-micro.*text-muted-foreground/);
    expect(skeleton).toMatch(/ITEM.*text-ui-caption/);
    expect(skeleton).not.toContain("~/.iflow/");
    expect(skeleton).not.toContain("字符");
    // 无外框：卡片容器不带边框 / 背景 / 阴影，仅保留宽度与外边距。
    expect(card.className).toBe("mt-4 w-full max-w-lg");
    expect(card.className).not.toContain("border");
    expect(card.className).not.toContain("bg-card");
    expect(card.className).not.toContain("shadow");
  });

  it("方案 3 布局：项 text-ui-caption、说明 text-ui-micro、组距 16px/组内 2px", () => {
    render(screenshotState());
    const card = summaryCard()!;
    expect(card.className).toBe("mt-4 w-full max-w-lg");
    expect(card.className).not.toContain("w-fit");
    const rows = itemRows(card);
    const first = rows[0]!;
    expect(first.className).toContain("text-ui-caption");
    expect(first.className).not.toContain("text-ui-body");
    expect(first.className).toContain("py-1.5");
    expect(first.className).toContain("px-3");
    const nameControl = rowControl(first);
    expect(nameControl.tagName).toBe("BUTTON");
    const nameSpan = nameControl.lastElementChild as HTMLElement;
    expect(nameSpan.className).toContain("text-muted-foreground");
    expect(nameSpan.className).toContain("hover:text-foreground");
    expect(nameSpan.className).toContain("truncate");
    expect(nameControl.firstElementChild!.getAttribute("class") ?? "").toContain("size-4");
    const tokenSpan = first.children[1] as HTMLElement;
    expect(tokenSpan.className).toContain("text-ui-micro");
    expect(tokenSpan.className).toContain("text-muted-foreground");
    expect(tokenSpan.className).toContain("tabular-nums");
    const desc = card.querySelector("p")!;
    expect(desc.className).toContain("text-ui-micro");
    expect(desc.className).toContain("leading-normal");
    expect(desc.className).toContain("text-muted-foreground/80");
    const header = card.firstElementChild as HTMLElement;
    expect(header.className).toContain("text-ui-micro");
    expect(header.className).toContain("text-muted-foreground");
    expect(header.className).toContain("font-normal");
    expect(header.className).not.toContain("text-ui-body");
    expect((header.firstElementChild as HTMLElement).className).toContain("text-muted-foreground");
    expect((header.firstElementChild as HTMLElement).className).not.toContain("font-medium");
    expect(header.querySelector("svg")!.getAttribute("class") ?? "").toContain("size-3");
    const group = card.querySelector("[data-kind]")!;
    expect(group.className).toContain("gap-0.5");
    expect((group.lastElementChild as HTMLElement).className).toContain("gap-0.5");
    expect(card.querySelector("[data-kind]")!.parentElement!.className).toContain("gap-4");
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
