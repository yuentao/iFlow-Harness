// @vitest-environment jsdom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { MessageList } from "../webview/src/components/MessageList";
import { initialSessionState, type SessionState } from "../shared/messages";
import type { StoreMockState } from "./helpers/store-mock";

/**
 * 统一 init 卡片必须出现在消息流中 init 那一轮附近，跟随后续思考/工具，
 * 而不是贴在面板底部的常驻条（App 里已无该挂载点）。
 *
 * 本文件同时约束「隐藏 /init 用户气泡」的渲染契约：普通模式下气泡不再渲染，
 * 卡片就地接替；锚点行既无气泡又无卡片时不留空 .cv-block；focusMode 仍保留
 * 气泡，避免仅含 /init 的会话整屏空白。
 */
const mocked = vi.hoisted(() => ({
  state: undefined as SessionState | undefined,
  focusMode: false,
}));
vi.mock("../webview/src/store", async () => {
  const { createStoreMock } = await import("./helpers/store-mock");
  const mock = createStoreMock();
  const live = () =>
    ({ ...mock.store, state: mocked.state, focusMode: mocked.focusMode }) as unknown as StoreMockState;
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
}));

let root: Root;
let container: HTMLDivElement;

beforeEach(() => {
  globalThis.IS_REACT_ACT_ENVIRONMENT = true;
  mocked.focusMode = false;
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
  container = document.createElement("div");
  document.body.append(container);
  root = createRoot(container);
});

afterEach(() => {
  act(() => root.unmount());
  container.remove();
});

/** 通过真实 host-message-bus 投递进度，覆盖「进度先于状态行到达」的实时场景。 */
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

it("状态行锚点：卡片就地接替 /init 气泡，气泡不渲染也不留空占位", () => {
  mocked.state = {
    ...initialSessionState(),
    status: "idle",
    blocks: [
      { kind: "user", id: "u-init", text: "/init" },
      { kind: "text", id: "i1", text: "正在生成项目索引…", system: true, systemKind: "init-index" },
      { kind: "text", id: "a1", text: "让我先看看项目结构。" },
    ],
  };
  act(() => root.render(<MessageList />));

  const scroll = container.querySelector(".message-scroll")!;
  const card = container.querySelector('[data-testid="init-index-card"]');
  expect(scroll).not.toBeNull();
  expect(card).not.toBeNull();
  expect(scroll.contains(card!)).toBe(true);

  // 同一状态行不再有多余的内联副本（BlockView 对 init-index 返回 null）。
  expect(scroll.textContent).not.toContain("正在生成项目索引…\n");
  // 普通模式：孤立的 /init 命令气泡不再出现在转录里（用 user-bubble 精确判定，
  // 避免与卡片标题/其它文案误匹配）。
  expect(container.querySelectorAll(".user-bubble")).toHaveLength(0);
  expect(scroll.textContent).not.toContain("/init");

  // /init 行不再有空包装：只剩状态行锚点（承载卡片）与后续助手正文。
  const blocks = Array.from(scroll.querySelectorAll(".cv-block"));
  expect(blocks).toHaveLength(2);
  const cardBlockIdx = blocks.findIndex((b) => b.querySelector('[data-testid="init-index-card"]'));
  expect(cardBlockIdx).toBe(0);
  // 卡片之后仍是本轮后续内容（思考/回复），视觉上连成一条流。
  expect(blocks[cardBlockIdx + 1]?.textContent).toContain("让我先看看项目结构。");
});

it("没有跑过 init 的会话不渲染卡片，普通用户气泡照常显示", () => {
  mocked.state = {
    ...initialSessionState(),
    status: "idle",
    blocks: [
      { kind: "user", id: "u1", text: "你好" },
      { kind: "text", id: "a1", text: "你好！有什么可以帮你？" },
    ],
  };
  act(() => root.render(<MessageList />));
  expect(container.querySelector('[data-testid="init-index-card"]')).toBeNull();
  // 隐藏只针对 /init 命令块，不得误伤普通用户消息。
  expect(container.querySelectorAll(".user-bubble")).toHaveLength(1);
  expect(container.querySelector(".user-bubble")!.textContent).toContain("你好");
});

it("回退锚点：找不到状态行时卡片仍落在 /init 那一轮的位置", () => {
  mocked.state = {
    ...initialSessionState(),
    status: "idle",
    blocks: [
      { kind: "user", id: "u-init", text: "/init" },
      { kind: "text", id: "a1", text: "让我先看看项目结构。" },
    ],
  };
  act(() => root.render(<MessageList />));
  // 实时发起时进度先于状态行到达：卡片必须凭进度出现，且不能漏掉先到的快照。
  post(progress({ completed: 1 }));

  const scroll = container.querySelector(".message-scroll")!;
  expect(container.querySelector('[data-testid="init-index-card"]')).not.toBeNull();
  expect(container.querySelectorAll(".user-bubble")).toHaveLength(0);
  expect(scroll.textContent).toContain("1/4");

  const blocks = Array.from(scroll.querySelectorAll(".cv-block"));
  expect(blocks).toHaveLength(2);
  // 回退锚点就是 /init 块：卡片落在第一个包装里，助手正文紧随其后。
  expect(blocks[0]!.querySelector('[data-testid="init-index-card"]')).not.toBeNull();
  expect(blocks[1]?.textContent).toContain("让我先看看项目结构。");
});

it("无进度且无状态行时不留空白占位", () => {
  mocked.state = {
    ...initialSessionState(),
    status: "idle",
    blocks: [
      { kind: "user", id: "u-init", text: "/init" },
      { kind: "text", id: "a1", text: "普通回复。" },
    ],
  };
  act(() => root.render(<MessageList />));

  const scroll = container.querySelector(".message-scroll")!;
  expect(container.querySelector('[data-testid="init-index-card"]')).toBeNull();
  expect(container.querySelectorAll(".user-bubble")).toHaveLength(0);
  // 既无气泡又无卡片的 /init 行整行跳过：只剩助手正文那一个 .cv-block。
  const blocks = Array.from(scroll.querySelectorAll(".cv-block"));
  expect(blocks).toHaveLength(1);
  expect(blocks[0]!.textContent).toContain("普通回复。");
  expect(blocks[0]!.textContent).not.toContain("/init");
});

it("focusMode 仍显示 /init 气泡，卡片以回退锚点就近渲染，不出现整屏空白", () => {
  mocked.state = {
    ...initialSessionState(),
    status: "idle",
    blocks: [
      { kind: "user", id: "u-init", text: "/init" },
      { kind: "text", id: "i1", text: "正在生成项目索引…", system: true, systemKind: "init-index" },
    ],
  };
  mocked.focusMode = true;
  act(() => root.render(<MessageList />));

  const scroll = container.querySelector(".message-scroll")!;
  // focusMode 过滤掉系统状态行，只剩用户块；气泡必须留着，否则整屏空白
  // （空状态按 state.blocks 判定，不会因过滤后的空列表出现）。
  expect(container.querySelectorAll(".user-bubble")).toHaveLength(1);
  expect(container.querySelector(".user-bubble")!.textContent).toContain("/init");
  // 卡片仍以 /init 块为回退锚点渲染，位置不跑到列表顶部。
  const card = container.querySelector('[data-testid="init-index-card"]');
  expect(card).not.toBeNull();
  expect(scroll.contains(card!)).toBe(true);
});