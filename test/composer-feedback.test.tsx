// @vitest-environment jsdom
/**
 * 对话区反馈（输入区）：
 *
 * 1. 粘贴/拖入文件先出现「暂存中…」占位 chip，宿主回包后替换为真实 chip。
 * 2. @文件搜索请求在飞时弹层显示「搜索中…」，回包后恢复。
 * 3. @文件夹解析在飞时出现「解析中…」占位卡，回包后变成上下文卡。
 * 4. 模型 / 思考强度 / 模式切换在飞时触发按钮显示 Loader2 并禁用，回包后恢复。
 * 5. 停止请求在飞时按钮显示「正在停止…」并禁用，状态回 idle 后恢复。
 */
import { act, type ReactNode } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Composer } from "../webview/src/components/Composer";
import { initialSessionState, type SessionState } from "../shared/messages";

const mocked = vi.hoisted(() => ({
  send: vi.fn(),
  notify: vi.fn(),
  beginPending: vi.fn(),
  state: undefined as SessionState | undefined,
  pending: null as { kind: string; target: string } | null,
}));

vi.mock("../webview/src/store", async () => {
  const { createStoreMock } = await import("./helpers/store-mock");
  const mock = createStoreMock();
  // 工厂兜住 ChatStore 全表面；本文件只覆盖可变会话、pending 与断言用 action。
  const live = () =>
    ({
      ...mock.store,
      state: mocked.state,
      pending: mocked.pending,
      send: mocked.send,
      beginPending: mocked.beginPending,
      notify: mocked.notify,
    }) as unknown as import("./helpers/store-mock").StoreMockState;
  const useChat = Object.assign(
    <T,>(selector: (s: ReturnType<typeof live>) => T): T => selector(live()),
    { getState: live },
  );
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
  modeDisplay: () => ({ label: "mode", desc: "" }),
}));
vi.mock("../webview/src/components/ui", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../webview/src/components/ui")>();
  return {
    ...actual,
    Dropdown: ({
      trigger,
      children,
    }: {
      trigger: (open: boolean) => ReactNode;
      children: ReactNode | ((close: () => void) => ReactNode);
    }) => (
      <>
        {trigger(false)}
        {typeof children === "function" ? children(() => {}) : children}
      </>
    ),
    fuzzyScore: () => 0,
  };
});

let root: Root;
let container: HTMLDivElement;

function makeState(overrides: Partial<SessionState> = {}): SessionState {
  return { ...initialSessionState(), status: "idle", ...overrides };
}

function render(overrides: Partial<SessionState> = {}): void {
  mocked.state = makeState(overrides);
  act(() => root.render(<Composer />));
}

function rerender(overrides: Partial<SessionState> = {}): void {
  mocked.state = makeState(overrides);
  act(() => root.render(<Composer />));
}

function change(textarea: HTMLTextAreaElement, value: string): void {
  act(() => {
    const setter = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, "value")!.set!;
    setter.call(textarea, value);
    textarea.dispatchEvent(new Event("input", { bubbles: true }));
  });
}

function pasteFiles(files: File[]): void {
  const textarea = container.querySelector("textarea")!;
  const event = new Event("paste", { bubbles: true, cancelable: true });
  Object.defineProperty(event, "clipboardData", { value: { files } });
  act(() => {
    textarea.dispatchEvent(event);
  });
}

function sentOfType(type: string): Record<string, unknown> | undefined {
  return mocked.send.mock.calls
    .map((call) => call[0] as Record<string, unknown>)
    .find((msg) => msg.type === type);
}

function hostMessage(data: Record<string, unknown>): void {
  act(() => {
    window.dispatchEvent(new MessageEvent("message", { data }));
  });
}

beforeEach(() => {
  globalThis.IS_REACT_ACT_ENVIRONMENT = true;
  mocked.send.mockReset();
  mocked.notify.mockReset();
  mocked.beginPending.mockReset();
  mocked.pending = null;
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
  Element.prototype.scrollIntoView = () => {};
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
});

afterEach(() => {
  act(() => root.unmount());
  container.remove();
});

describe("文件暂存占位", () => {
  it("粘贴后立即出现「暂存中…」占位，回包后替换为真实 chip", async () => {
    render();
    pasteFiles([new File(["hello"], "notes.txt", { type: "text/plain" })]);

    // 占位在 FileReader / 宿主回包之前就可见。
    expect(container.textContent).toContain("暂存中…");
    expect(container.textContent).toContain("notes.txt");

    // FileReader 读完 → stageFiles 发出。
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 50));
    });
    const staged = sentOfType("stageFiles");
    expect(staged).toBeTruthy();

    // 宿主回包 → 占位消失，真实附件 chip 出现（title 是绝对路径）。
    hostMessage({ type: "stagedFiles", requestId: staged!.requestId, paths: ["C:\\tmp\\notes.txt"] });
    expect(container.textContent).not.toContain("暂存中…");
    const chip = [...container.querySelectorAll("span")].find(
      (span) => span.getAttribute("title") === "C:\\tmp\\notes.txt",
    );
    expect(chip?.textContent).toContain("notes.txt");
  });
});

describe("@ 搜索与上下文解析的进行态", () => {
  it("搜索请求在飞时显示「搜索中…」，回包后恢复为空结果", async () => {
    render();
    const textarea = container.querySelector("textarea")!;
    change(textarea, "@a");
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 150));
    });
    expect(container.textContent).toContain("搜索中…");

    const search = sentOfType("searchFiles");
    expect(search).toBeTruthy();
    hostMessage({ type: "fileList", requestId: search!.requestId, hits: [] });
    expect(container.textContent).not.toContain("搜索中…");
    expect(container.textContent).toContain("无匹配文件");
  });

  it("文件夹解析在飞时显示「解析中…」，回包后变成上下文卡", async () => {
    render();
    const textarea = container.querySelector("textarea")!;
    change(textarea, "@/");
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 150));
    });
    const search = sentOfType("searchFiles");
    expect(search).toBeTruthy();
    hostMessage({ type: "fileList", requestId: search!.requestId, hits: [{ path: "src" }] });

    const row = [...container.querySelectorAll("button")].find((b) => b.textContent === "src");
    expect(row).toBeTruthy();
    act(() => {
      row!.dispatchEvent(new MouseEvent("mousedown", { bubbles: true, cancelable: true }));
    });

    expect(container.textContent).toContain("解析中…");
    const resolve = sentOfType("resolveContext");
    expect(resolve).toBeTruthy();
    hostMessage({
      type: "contextResolved",
      requestId: resolve!.requestId,
      kind: "folder",
      label: "src",
      detail: "",
      content: "ab",
    });
    expect(container.textContent).not.toContain("解析中…");
    expect(container.textContent).toContain("2 字符");
  });
});

describe("切换控件的进行态", () => {
  const models = [
    { id: "m1", name: "Model One" },
    { id: "m2", name: "Model Two" },
  ];
  it("模型切换在飞时显示 Loader2 且禁用，回包后恢复", () => {
    render({ models, currentModelId: "m1" });
    expect(container.querySelector('button[title="模型"]')).toBeTruthy();

    mocked.pending = { kind: "model", target: "m2" };
    act(() => root.render(<Composer />));
    const busy = container.querySelector<HTMLButtonElement>('button[title="切换中…"]');
    expect(busy).toBeTruthy();
    expect(busy!.disabled).toBe(true);
    expect(busy!.querySelector(".animate-spin")).toBeTruthy();

    mocked.pending = null;
    act(() => root.render(<Composer />));
    expect(container.querySelector('button[title="模型"]')).toBeTruthy();
    expect(container.querySelector('button[title="切换中…"]')).toBeNull();
  });

  it("思考强度切换在飞时同样显示 Loader2", () => {
    render({ models, currentModelId: "m1" });
    mocked.pending = { kind: "think", target: "deep" };
    act(() => root.render(<Composer />));
    expect(container.querySelector('button[title="切换中…"]')).toBeTruthy();
  });

  });

describe("停止请求的进行态", () => {
  it("点击停止后按钮显示「正在停止…」并禁用，状态回 idle 后恢复", () => {
    render({ status: "streaming" });
    const stop = container.querySelector<HTMLButtonElement>('button[title="停止生成"]');
    expect(stop).toBeTruthy();
    act(() => stop!.click());
    expect(mocked.send).toHaveBeenCalledWith({ type: "cancel" });

    const stopping = container.querySelector<HTMLButtonElement>('button[title="正在停止…"]');
    expect(stopping).toBeTruthy();
    expect(stopping!.disabled).toBe(true);
    expect(stopping!.querySelector(".animate-spin")).toBeTruthy();

    rerender({ status: "idle" });
    expect(container.querySelector('button[title="正在停止…"]')).toBeNull();
    expect(container.querySelector('button[title="停止生成"]')).toBeNull();
    expect(container.textContent).toContain("发送");
  });

  it("宿主报告 cancelling 时重复点击停止是幂等的：按钮禁用且不再发 cancel", () => {
    render({ status: "streaming", cancelling: true });
    const stopping = container.querySelector<HTMLButtonElement>('button[title="正在停止…"]');
    expect(stopping).toBeTruthy();
    expect(stopping!.disabled).toBe(true);

    act(() => stopping!.click());
    expect(mocked.send).not.toHaveBeenCalledWith({ type: "cancel" });
  });

  it("点击停止后宿主回 cancelling：按钮保持「正在停止…」，不退回「停止生成」", () => {
    render({ status: "streaming" });
    act(() => container.querySelector<HTMLButtonElement>('button[title="停止生成"]')!.click());
    expect(mocked.send).toHaveBeenCalledWith({ type: "cancel" });

    // 宿主把权威的「正在停止」推回来：即使本地兜底计时器将来会到期，
    // 只要宿主还在 cancelling + streaming，按钮就不得回到可点的「停止生成」。
    rerender({ status: "streaming", cancelling: true });
    const stopping = container.querySelector<HTMLButtonElement>('button[title="正在停止…"]');
    expect(stopping).toBeTruthy();
    expect(stopping!.disabled).toBe(true);
    expect(container.querySelector('button[title="停止生成"]')).toBeNull();
  });
});

describe("ESC 停止生成的让位", () => {
  function esc(): void {
    act(() => {
      window.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true }));
    });
  }

  it("无待决卡时 ESC 停止生成", () => {
    render({ status: "streaming" });
    esc();
    expect(mocked.send).toHaveBeenCalledWith({ type: "cancel" });
  });

  it("有审批卡待决时 ESC 让位给卡片，不停止生成", () => {
    const state = makeState({ status: "streaming" });
    state.pendingApproval = {
      id: "a-1",
      toolName: "write_file",
      title: "write",
      toolKind: "edit",
      locations: [],
      options: [{ optionId: "o", name: "允许", kind: "allow_once" }],
      deadline: Date.now() + 60_000,
      timeoutMs: 60_000,
    };
    mocked.state = state;
    act(() => root.render(<Composer />));
    esc();
    expect(mocked.send).not.toHaveBeenCalledWith({ type: "cancel" });
  });

  it("有提问卡待决时 ESC 让位给卡片，不停止生成", () => {
    const state = makeState({ status: "streaming" });
    state.pendingQuestions = {
      id: "q-1",
      questions: [{ header: "h", question: "Q?", options: [], multiSelect: false }],
      deadline: Date.now() + 60_000,
      timeoutMs: 60_000,
    };
    mocked.state = state;
    act(() => root.render(<Composer />));
    esc();
    expect(mocked.send).not.toHaveBeenCalledWith({ type: "cancel" });
  });

  it("事件已被 defaultPrevented 时不重复停止生成", () => {
    render({ status: "streaming" });
    act(() => {
      const event = new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true });
      event.preventDefault();
      window.dispatchEvent(event);
    });
    expect(mocked.send).not.toHaveBeenCalledWith({ type: "cancel" });
  });
});

describe("多模态图片说明（方案 C）", () => {
  function changeInput(input: HTMLInputElement, value: string): void {
    act(() => {
      const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!;
      setter.call(input, value);
      input.dispatchEvent(new Event("input", { bubbles: true }));
    });
  }

  function pressEnter(): void {
    const textarea = container.querySelector("textarea")!;
    act(() => {
      textarea.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true, cancelable: true }));
    });
  }

  const imageFiles = (count: number): File[] =>
    Array.from({ length: count }, (_, i) => new File([new Uint8Array([1, 2, 3])], `shot${i + 1}.png`, { type: "image/png" }));

  async function settleReaders(): Promise<void> {
    // FileReader 的 load 事件是异步派发的；固定 sleep 在慢速/高负载的 CI
    // runner 上会在图片落地前就返回（macOS 上观察到的 flake）。改为轮询
    // DOM，直到每个图片槽都拿到 data URL（槽数 = 说明输入数），确定性等待。
    // 每轮单独 act + 短 sleep 给 React 一个 flush 边界，避免把 vi.waitFor
    // 包在 act 里导致 DOM 永远不刷新。
    const deadline = Date.now() + 2000;
    for (;;) {
      await act(async () => {
        await new Promise((resolve) => setTimeout(resolve, 10));
      });
      const previews = container.querySelectorAll('img[src^="data:image/png;base64,"]');
      const captions = container.querySelectorAll('input[aria-label$="图片的说明"]');
      if (previews.length > 0 && previews.length === captions.length) return;
      if (Date.now() > deadline) {
        throw new Error(`等待图片预览超时：previews=${previews.length} captions=${captions.length}`);
      }
    }
  }

  it("粘贴图片后立即显示预览、逐图说明输入与「已附加 N 张」提示", async () => {
    render();
    pasteFiles(imageFiles(1));
    await settleReaders();

    // 预览：data URL 的 <img> 当场出现（不等宿主回包）。
    expect(container.querySelector('img[src^="data:image/png;base64,"]')).toBeTruthy();
    // 提示走现有 toast（notify），不自绘浮层。
    expect(mocked.notify).toHaveBeenCalledWith("已附加 1 张图片", "info");
    // 说明输入是套件 TextInput（原生 input + aria-label）。
    const caption = container.querySelector('input[aria-label="第 1 张图片的说明"]') as HTMLInputElement | null;
    expect(caption).toBeTruthy();
    expect(caption!.getAttribute("placeholder")).toContain("报错弹窗");
  });

  it("提交时把逐图说明随 sendPrompt 一起发出", async () => {
    render();
    pasteFiles(imageFiles(1));
    await settleReaders();

    const caption = container.querySelector('input[aria-label="第 1 张图片的说明"]') as HTMLInputElement;
    changeInput(caption, "报错弹窗");
    pressEnter();

    const sent = sentOfType("sendPrompt");
    expect(sent).toBeTruthy();
    expect(sent!.images).toEqual([expect.objectContaining({ mimeType: "image/png" })]);
    expect(sent!.imageCaptions).toEqual(["报错弹窗"]);
    expect((sent!.images as { data: string }[])[0]!.data).not.toBe("");
  });

  it("超过 4 张时明确提示已忽略的数量", async () => {
    render();
    pasteFiles(imageFiles(6));
    await settleReaders();

    expect(mocked.notify).toHaveBeenCalledWith("最多 4 张图片，已忽略 2 张", "warning");
    // 只保留 4 个说明输入。
    expect(container.querySelectorAll('input[aria-label$="图片的说明"]')).toHaveLength(4);
  });
});
