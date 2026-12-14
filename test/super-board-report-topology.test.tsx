// @vitest-environment jsdom
/**
 * 看板「汇报摘要 + 协作拓扑」组件回归（jsdom）。
 *
 * 直接渲染 SuperAgentBoard 并断言真实 DOM，不测内部函数：
 *   · 展开行静态展示一条有界的汇报摘要，超长截断且全文进 title，无展开开关；
 *   · 没有 summary 时回退 reports 最后一条；无汇报给中性空态，不编造内容；
 *   · 折叠行的紧凑徒标展示批次 / 依赖，阻塞与上游失败状态可读；
 *   · 旧数据（无 batch / dependsOn / summary / reports）不崩溃、不渲染空徒标。
 */
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { SuperBoardSession } from "../shared/super-board";
import { SuperAgentBoard } from "../webview/src/components/SuperAgentBoard";

const store = vi.hoisted(() => ({ current: {} as Record<string, unknown> }));

vi.mock("../webview/src/store", () => ({
  useChat: Object.assign(
    (selector: (state: Record<string, unknown>) => unknown) => selector(store.current),
    { getState: () => store.current },
  ),
}));

const translate = vi.hoisted(() =>
  vi.fn((s: string, ...args: Array<string | number>) => {
    let out = s;
    args.forEach((arg, i) => {
      out = out.replaceAll(`{${i}}`, String(arg));
    });
    return out;
  }),
);
vi.mock("../webview/src/i18n", () => ({ t: translate }));

const send = vi.fn();

const NOW = 1_700_000_000_000;

function session(overrides: Partial<SuperBoardSession> = {}): SuperBoardSession {
  return {
    id: "super-1",
    title: "修复登录跳转",
    task: "修好登录跳转并补单测",
    status: "running",
    isolation: { kind: "git_worktree", path: "/tmp/wt", branch: "iflow/super/a", baseRef: "abc" },
    createdAt: NOW - 120_000,
    updatedAt: NOW - 5_000,
    reports: [],
    ...overrides,
  };
}

let root: Root;
let container: HTMLDivElement;

beforeEach(() => {
  globalThis.IS_REACT_ACT_ENVIRONMENT = true;
  vi.useFakeTimers();
  vi.setSystemTime(NOW);
  send.mockReset();
  translate.mockClear();
  class Observer {
    observe(): void {}
    unobserve(): void {}
    disconnect(): void {}
  }
  (globalThis as unknown as Record<string, unknown>).ResizeObserver = Observer;
  (globalThis as unknown as Record<string, unknown>).IntersectionObserver = Observer;
  container = document.createElement("div");
  document.body.append(container);
  root = createRoot(container);
});

afterEach(() => {
  act(() => root.unmount());
  container.remove();
  vi.useRealTimers();
});

function render(sessions: SuperBoardSession[]): void {
  store.current = {
    state: { superSessions: sessions, qqTasks: [] },
    superTranscripts: {},
    superResidueList: null,
    superResidueLoading: false,
    requestSuperResidueList: () => {},
    handleSuperResidueAction: () => {},
    send,
  };
  act(() => root.render(<SuperAgentBoard />));
}

function control(): HTMLButtonElement {
  const el = document.querySelector<HTMLButtonElement>('button[aria-label="超流体看板"]');
  expect(el).toBeTruthy();
  return el!;
}

function expand(): void {
  // 有待答会话时看板挂载即自动展开；再点控制按钮反而会收起。
  if (document.getElementById("super-board-panel")) return;
  act(() => control().click());
}

function rowButton(title: string): HTMLButtonElement {
  const el = [...document.body.querySelectorAll<HTMLButtonElement>("button")].find((b) =>
    (b.textContent ?? "").includes(title),
  );
  expect(el).toBeTruthy();
  return el!;
}

function panel(): HTMLElement {
  const el = document.getElementById("super-board-panel");
  expect(el).toBeTruthy();
  return el!;
}

function openRow(title: string): void {
  act(() => rowButton(title).click());
}

describe("汇报摘要 · 静态有界展示", () => {
  it("展开行显示 session.summary 一条摘要，无展开/收起开关", () => {
    render([session({ summary: "已完成登录页修复，补了 3 个单测" })]);
    expand();
    openRow("修复登录跳转");

    const summary = panel().querySelector<HTMLElement>('[data-super-report-summary="super-1"]');
    expect(summary).toBeTruthy();
    expect(summary!.textContent).toContain("已完成登录页修复，补了 3 个单测");
    // 摘要行内没有任何新增控件的开关（用户反感无意义的展开/收起）。
    expect(summary!.querySelector("button")).toBeNull();
    expect(summary!.textContent).not.toMatch(/展开|收起/);
  });

  it("没有 summary 时回退到 reports 最后一条", () => {
    render([
      session({
        summary: undefined,
        reports: [
          { state: "progress", summary: "旧进展", at: NOW - 2_000 },
          { state: "ready", summary: "最终交付：接口已联调", at: NOW - 1_000 },
        ],
      }),
    ]);
    expand();
    openRow("修复登录跳转");

    const summary = panel().querySelector<HTMLElement>('[data-super-report-summary="super-1"]');
    expect(summary!.textContent).toContain("最终交付：接口已联调");
    expect(summary!.textContent).not.toContain("旧进展");
  });

  it("超长摘要截断显示，完整正文只进 title", () => {
    const long = "汇报内容".repeat(60); // 240 字符，远超 120 上限
    render([session({ summary: long })]);
    expand();
    openRow("修复登录跳转");

    const summary = panel().querySelector<HTMLElement>('[data-super-report-summary="super-1"]');
    const text = summary!.textContent ?? "";
    expect(text).toContain("…");
    // 「汇报：」前缀 3 字符 + 上限 120 字符，行内绝不铺开全文。
    expect(text.length).toBeLessThanOrEqual(3 + 120);
    expect(text.length).toBeLessThan(long.length);
    const labelled = summary!.querySelector<HTMLElement>("[title]");
    expect(labelled!.getAttribute("title")).toBe(`汇报：${long}`);
  });

  it("无汇报时显示中性空态，不编造内容", () => {
    render([session({ summary: undefined, reports: [] })]);
    expand();
    openRow("修复登录跳转");

    const summary = panel().querySelector<HTMLElement>('[data-super-report-summary="super-1"]');
    expect(summary!.textContent).toContain("暂无汇报");
    expect(summary!.textContent).not.toMatch(/undefined|NaN|null/);
  });
});

describe("协作拓扑 · 紧凑徒标", () => {
  it("折叠行显示批次与依赖，完整依赖进 title", () => {
    render([session({ batch: 2, dependsOn: ["auth-core", "api"] })]);
    expand();

    const badge = panel().querySelector<HTMLElement>('[data-super-topology="super-1"]');
    expect(badge).toBeTruthy();
    expect(badge!.textContent).toContain("批次 2");
    expect(badge!.textContent).toContain("依赖");
    expect(badge!.textContent).toContain("auth-core");
    const chip = badge!.querySelector<HTMLElement>(".chip-fade");
    expect(chip!.getAttribute("title")).toContain("auth-core、api");
    // 窄屏隐藏，避免挤压标题（与行内其它 chip 同一策略）。
    expect(badge!.className).toContain("max-[380px]:hidden");
  });

  it("依赖阻塞时徒标把状态词并入可见文案并转警示色", () => {
    render([
      session({ id: "blocked-1", title: "被阻塞任务", status: "awaiting_input", dependsOn: ["auth-core"] }),
    ]);
    expand();

    const badge = panel().querySelector<HTMLElement>('[data-super-topology="blocked-1"]');
    expect(badge!.textContent).toContain("依赖受阻");
    expect(badge!.querySelector<HTMLElement>(".chip-fade")!.className).toContain("bg-warning/15");
  });

  it("上游失败时徒标把状态词并入可见文案并转危险色", () => {
    render([
      session({
        id: "failed-1",
        title: "上游失败任务",
        status: "failed",
        dependsOn: ["auth-core"],
        lastError: { kind: "terminal", message: "上游失败，已跳过", at: NOW - 1_000 },
      }),
    ]);
    expand();

    const badge = panel().querySelector<HTMLElement>('[data-super-topology="failed-1"]');
    expect(badge!.textContent).toContain("上游失败");
    expect(badge!.querySelector<HTMLElement>(".chip-fade")!.className).toContain("bg-destructive/15");
  });

  it("无批次也无依赖时不渲染徒标，旧数据不出现空壳", () => {
    render([session({ batch: undefined, dependsOn: undefined })]);
    expand();

    expect(panel().querySelector('[data-super-topology="super-1"]')).toBeNull();
    expect(panel().textContent).not.toMatch(/undefined|NaN|批次 0/);
  });
});
