// @vitest-environment jsdom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { QuestionCard } from "../webview/src/components/QuestionCard";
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
    {
      header: "notes",
      question: "Anything else worth noting?",
      options: [],
      multiSelect: false,
    },
  ],
  deadline: Date.now() + 60_000,
  timeoutMs: 60_000,
};

let root: Root;
let container: HTMLDivElement;

beforeEach(() => {
  send.mockReset();
  globalThis.IS_REACT_ACT_ENVIRONMENT = true;
  container = document.createElement("div");
  document.body.append(container);
  root = createRoot(container);
});

afterEach(() => {
  act(() => root.unmount());
  container.remove();
});

function key(keyValue: string) {
  act(() => {
    window.dispatchEvent(new KeyboardEvent("keydown", { key: keyValue, bubbles: true }));
  });
}

it("dismisses a question card on Esc with an empty answer, and consumes the event", () => {
  act(() => root.render(<QuestionCard pending={QUESTIONS} />));
  const event = new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true });
  act(() => {
    window.dispatchEvent(event);
  });
  expect(send).toHaveBeenCalledWith({ type: "answerQuestions", id: "q-1", answers: {} });
  expect(event.defaultPrevented).toBe(true);
});

it("does not let a covered question card answer Esc", () => {
  act(() =>
    root.render(
      <>
        <QuestionCard pending={{ ...QUESTIONS, id: "q-under" }} active={false} />
        <QuestionCard pending={{ ...QUESTIONS, id: "q-top" }} />
      </>,
    ),
  );
  key("Escape");
  expect(send).toHaveBeenCalledTimes(1);
  expect(send).toHaveBeenCalledWith(expect.objectContaining({ type: "answerQuestions", id: "q-top" }));
});

it("keeps a single free-text Enter local: it confirms that answer, not the card", () => {
  act(() => root.render(<QuestionCard pending={QUESTIONS} />));
  const other = [...container.querySelectorAll("button")].find((b) => b.textContent.includes("其他"));
  expect(other).toBeTruthy();
  act(() => other!.click());
  const input = container.querySelector("input");
  expect(input).toBeTruthy();
  act(() => {
    input!.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true }));
  });
  expect(send).not.toHaveBeenCalled();
});

it("commits the whole question card only from the explicit submit button", () => {
  act(() => root.render(<QuestionCard pending={QUESTIONS} />));
  const submitBtn = [...container.querySelectorAll("button")].find((b) => b.textContent === "提交回答");
  expect(submitBtn).toBeTruthy();
  act(() => {
    submitBtn!.click();
  });
  expect(send).toHaveBeenCalledWith(expect.objectContaining({ type: "answerQuestions", id: "q-1" }));
});

/**
 * Overlay height contract (narrow-window regression): the pending card is
 * bottom-aligned in a shell that starts below the header. The card must cap
 * at that shell (max-h-full) and scroll its BODY internally, so long question
 * / option copy can never grow the card upward over the header (which made
 * the header controls unclickable). The action row must stay outside the
 * scroll body: it is the one thing that must never scroll away.
 */
function expectCappedCard(root: Element, actionRowLabel: string) {
  expect(root.classList.contains("max-h-full")).toBe(true);
  expect(root.classList.contains("flex-col")).toBe(true);

  const bodies = [...root.querySelectorAll<HTMLElement>("*")].filter(
    (el) => el.classList.contains("min-h-0") && el.classList.contains("overflow-y-auto"),
  );
  // Exactly one scroll body — a second one would mean a nested scroll region
  // competing with the card-level scroll.
  expect(bodies).toHaveLength(1);
  const body = bodies[0]!;

  const actions = root.querySelector<HTMLElement>(
    `[role="group"][aria-label="${actionRowLabel}"]`,
  );
  expect(actions).toBeTruthy();
  // DOM structure, not just a class-name string: the action row is a sibling
  // of the scroll body, never a descendant of it.
  expect(body.contains(actions!)).toBe(false);
  expect(root.contains(actions!)).toBe(true);

  return { body, actions: actions! };
}

it("caps the question card and keeps its action row outside the scroll body", () => {
  act(() => root.render(<QuestionCard pending={QUESTIONS} />));
  const { actions } = expectCappedCard(container.firstElementChild!, "回答操作");
  expect(actions.querySelectorAll("button")).toHaveLength(2);
});

/** Dispatch a key event another handler already consumed (`defaultPrevented`). */
function keyAlreadyHandled(keyValue: string) {
  act(() => {
    const event = new KeyboardEvent("keydown", { key: keyValue, bubbles: true, cancelable: true });
    event.preventDefault();
    window.dispatchEvent(event);
  });
}

/**
 * Gate contract (QuestionCard `window` keydown handler): a shortcut must not
 * dismiss a card when the event was already consumed by a handler above it.
 * The card checks `e.defaultPrevented` before doing anything, so a second
 * consumer of the same key can never silently dismiss behind the user's back.
 */
it("ignores an already-defaultPrevented Escape on a question card", () => {
  act(() => root.render(<QuestionCard pending={QUESTIONS} />));
  keyAlreadyHandled("Escape");
  expect(send).not.toHaveBeenCalled();
});

it("ignores Escape on a question card while a modal sits above it", () => {
  act(() => root.render(<QuestionCard pending={QUESTIONS} />));
  const backdrop = document.createElement("div");
  backdrop.className = "auth-backdrop";
  document.body.append(backdrop);
  key("Escape");
  expect(send).not.toHaveBeenCalled();
  backdrop.remove();
});

it("ignores Escape on a question card originating from a select element", () => {
  act(() => root.render(<QuestionCard pending={QUESTIONS} />));
  const select = document.createElement("select");
  document.body.append(select);
  act(() => {
    select.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
  });
  expect(send).not.toHaveBeenCalled();
  select.remove();
});

/** Dispatch a key on whatever currently owns focus — a real keystroke always
 * targets the focused element, which is what makes the autofocus race visible. */
function keyAtFocus(keyValue: string) {
  act(() => {
    (document.activeElement ?? window).dispatchEvent(
      new KeyboardEvent("keydown", { key: keyValue, bubbles: true, cancelable: true }),
    );
  });
}

/** IME keystrokes: the composition start/commit can carry keyCode 229 / key
 * "Process" while isComposing is already false. */
function imeKey(keyValue: string, keyCode?: number) {
  act(() => {
    const event = new KeyboardEvent("keydown", { key: keyValue, bubbles: true, cancelable: true });
    if (keyCode !== undefined) Object.defineProperty(event, "keyCode", { value: keyCode });
    window.dispatchEvent(event);
  });
}

it("弹问答卡时不抢走正在输入的 textarea 焦点，后续按键不误触 Esc", () => {
  const textarea = document.createElement("textarea");
  document.body.append(textarea);
  act(() => textarea.focus());

  act(() => root.render(<QuestionCard pending={QUESTIONS} />));
  expect(document.activeElement).toBe(textarea);

  keyAtFocus("Escape");
  expect(send).not.toHaveBeenCalled();
  textarea.remove();
});

it("问答卡忽略 IME 组合键（keyCode 229），不误判为 Esc", () => {
  act(() => root.render(<QuestionCard pending={QUESTIONS} />));
  imeKey("Escape", 229);
  expect(send).not.toHaveBeenCalled();
});