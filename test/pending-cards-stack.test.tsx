// @vitest-environment jsdom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { PendingCards } from "../webview/src/components/PendingCards";
import type { PendingQuestionsUi } from "../shared/messages";

const send = vi.hoisted(() => vi.fn());
vi.mock("../webview/src/store", async () => {
  const { createStoreMock } = await import("./helpers/store-mock");
  const mock = createStoreMock();
  // 断言仍落在文件级 send 上；把它接到工厂 store，其余全表面由工厂兜住。
  mock.store.send = send;
  return mock;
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

const QUESTIONS: PendingQuestionsUi = {
  id: "q-1",
  questions: [
    {
      header: "framework",
      question: "Which framework?",
      options: [{ label: "React", description: "React 19 with hooks" }],
      multiSelect: false,
    },
  ],
  deadline: Date.now() + 60_000,
  timeoutMs: 60_000,
};

type Props = {
  pendingQuestions: PendingQuestionsUi | null;
};

const NONE: Props = { pendingQuestions: null };

let root: Root;
let wrapper: HTMLDivElement;

beforeEach(() => {
  send.mockReset();
  globalThis.IS_REACT_ACT_ENVIRONMENT = true;
  const container = document.createElement("div");
  document.body.append(container);
  // PendingCards mirrors --pending-card-h onto its overlay's parent (the
  // transcript wrapper in the real app), so the test needs that parent.
  wrapper = document.createElement("div");
  container.append(wrapper);
  root = createRoot(wrapper);
});

afterEach(() => {
  act(() => root.unmount());
  wrapper.parentElement?.remove();
});

function render(props: Partial<Props>) {
  act(() => root.render(<PendingCards {...NONE} {...props} />));
}

function slot(kind: "questions"): HTMLElement {
  const node = document.querySelector<HTMLElement>(`[data-pending-slot="${kind}"]`);
  expect(node, `slot ${kind}`).not.toBeNull();
  return node!;
}

/** The stack counter is the only button that controls the card list. */
function counterOrNull(): HTMLButtonElement | null {
  return document.querySelector<HTMLButtonElement>("[data-pending-counter]");
}

/** The overlay shell — in the list layout it is the vertical scroll container. */
function overlay(): HTMLElement {
  const node = document.querySelector<HTMLElement>("[data-pending-overlay]");
  expect(node, "overlay").not.toBeNull();
  return node!;
}

describe("PendingCards", () => {
  it("单卡：完整渲染提问卡，不出现计数器与露边", () => {
    render({ pendingQuestions: QUESTIONS });

    expect(document.querySelectorAll('[role="alertdialog"]')).toHaveLength(1);
    // No counter at all: nothing is covered.
    expect(counterOrNull()).toBeNull();

    const only = slot("questions");
    expect(only.getAttribute("aria-hidden")).toBeNull();
    expect(only.hasAttribute("inert")).toBe(false);
    expect(only.style.height).toBe("");
    // Card stays a direct flex item of the overlay (bottom-aligned list).
    expect(only.className).toContain("contents");
  });

  it("清空后回到初始态：无残留卡片/计数器，清掉 --pending-card-h", () => {
    render({ pendingQuestions: QUESTIONS });
    expect(wrapper.style.getPropertyValue("--pending-card-h")).not.toBe("");

    render({});

    expect(document.querySelector("[data-pending-slot]")).toBeNull();
    expect(document.querySelector("[data-pending-top]")).toBeNull();
    expect(wrapper.style.getPropertyValue("--pending-card-h")).toBe("");

    // A fresh question starts a fresh layout (no stale clearance / stamps).
    render({ pendingQuestions: QUESTIONS });
    expect(counterOrNull()).toBeNull();
    expect(slot("questions").getAttribute("aria-hidden")).toBeNull();
  });
});

/**
 * The single question card is bottom-aligned in a shell that scrolls as a
 * list; there is no counter, so the overlay must not carry the `pt-1` top
 * padding that the expanded multi-card list needed for its sticky counter
 * button (that padding would shift the only card by 4px).
 */
describe("PendingCards 单卡布局", () => {
  it("单卡态：容器无顶部内边距（单卡布局零变化）", () => {
    render({ pendingQuestions: QUESTIONS });

    expect(overlay().className).toContain("overflow-y-auto");
    expect(overlay().className).not.toContain("pt-1");
    // 单卡态没有计数按钮，也就没有 sticky 裁切问题。
    expect(counterOrNull()).toBeNull();
  });
});