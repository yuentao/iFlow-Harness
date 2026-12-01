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
 */
const mocked = vi.hoisted(() => ({ state: undefined as SessionState | undefined }));
vi.mock("../webview/src/store", async () => {
  const { createStoreMock } = await import("./helpers/store-mock");
  const mock = createStoreMock();
  const live = () => ({ ...mock.store, state: mocked.state }) as unknown as StoreMockState;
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

it("init 卡片渲染在消息滚动区内、紧跟 /init 那一轮的状态行之后", () => {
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
  // 卡片之后仍是本轮后续内容（思考/回复），视觉上连成一条流。
  const blocks = Array.from(scroll.querySelectorAll(".cv-block"));
  const cardBlockIdx = blocks.findIndex((b) => b.querySelector('[data-testid="init-index-card"]'));
  expect(cardBlockIdx).toBeGreaterThanOrEqual(0);
  expect(blocks[cardBlockIdx + 1]?.textContent).toContain("让我先看看项目结构。");
});

it("没有跑过 init 的会话不渲染卡片", () => {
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
});
