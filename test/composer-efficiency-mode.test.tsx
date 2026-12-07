// @vitest-environment jsdom
/**
 * Composer 的提示词档位（效率开关）分段控件。
 *
 * 三件事钉死：①默认档位「平稳」被选中，且没有模型（models 为空）时控件依然
 * 可见 —— 它刻意不在 `models.length > 0` 条件里；②点「速推」把
 * `efficiencyMode: "turbo"` 交给 updateHostSetting（宿主据此写用户设置）；
 * ③「平稳」只是值本身，UI 层不触发任何额外的 prompt 注入（注入在 host 侧，
 * 按档位变化决定），因此断言只落在取值上。
 */
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Composer } from "../webview/src/components/Composer";
import { initialSessionState, type SessionState } from "../shared/messages";

const mocked = vi.hoisted(() => ({
  send: vi.fn(),
  notify: vi.fn(),
  updateHostSetting: vi.fn(),
  state: undefined as SessionState | undefined,
  efficiencyMode: "steady" as "steady" | "strict" | "turbo",
}));

vi.mock("../webview/src/store", async () => {
  const { createStoreMock } = await import("./helpers/store-mock");
  const mock = createStoreMock();
  // 工厂兜住 ChatStore 全表面；本文件只覆盖可变会话、档位设置与断言用 action。
  const live = () =>
    ({
      ...mock.store,
      state: mocked.state,
      send: mocked.send,
      notify: mocked.notify,
      updateHostSetting: mocked.updateHostSetting,
      hostSettings: { ...mock.store.hostSettings, efficiencyMode: mocked.efficiencyMode },
    }) as unknown as import("./helpers/store-mock").StoreMockState;
  const useChat = Object.assign(
    <T,>(selector: (s: ReturnType<typeof live>) => T): T => selector(live()),
    { getState: live },
  );
  return { ...mock, useChat, getState: live };
});
vi.mock("../webview/src/i18n", () => ({
  t: (s: string, ...args: unknown[]) => `${s}${args.length ? ` ${args.join(" ")}` : ""}`,
  modeDisplay: () => ({ label: "mode", desc: "" }),
}));

if (!("ResizeObserver" in globalThis)) {
  (globalThis as { ResizeObserver?: unknown }).ResizeObserver = class {
    observe(): void {}
    unobserve(): void {}
    disconnect(): void {}
  };
}
if (!Element.prototype.scrollIntoView) {
  Element.prototype.scrollIntoView = () => {};
}
/** React 19 refuses `act()` unless the environment declares itself act-capable. */
(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let root: Root;
let container: HTMLDivElement;

/** 没有模型的会话：用来证明档位控件不受 `models.length > 0` 门控。 */
function emptyModelState(): SessionState {
  const state = initialSessionState();
  state.status = "idle";
  state.sessionId = "s1";
  state.activeSessionId = "s1";
  state.models = [];
  state.currentModelId = null;
  return state;
}

function render(): void {
  act(() => root.render(<Composer />));
}

function group(): HTMLElement {
  const el = container.querySelector<HTMLElement>('[role="radiogroup"][aria-label="提示词档位"]');
  expect(el).toBeTruthy();
  return el!;
}

function option(label: string): HTMLButtonElement {
  const el = [...group().querySelectorAll<HTMLButtonElement>('[role="radio"]')].find(
    (b) => b.textContent?.trim() === label,
  );
  expect(el, `缺少「${label}」选项`).toBeTruthy();
  return el!;
}

beforeEach(() => {
  mocked.state = emptyModelState();
  mocked.send.mockReset();
  mocked.notify.mockReset();
  mocked.updateHostSetting.mockReset();
  mocked.efficiencyMode = "steady";
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
});

afterEach(() => {
  act(() => root.unmount());
  container.remove();
});

describe("Composer · 提示词档位（效率开关）", () => {
  it("没有模型时也渲染出档位控件，默认选中「平稳」", () => {
    render();
    expect(option("平稳").getAttribute("aria-checked")).toBe("true");
    expect(option("严格").getAttribute("aria-checked")).toBe("false");
    expect(option("速推").getAttribute("aria-checked")).toBe("false");
  });

  it("点「速推」把 efficiencyMode: turbo 交给宿主设置", () => {
    render();
    act(() => option("速推").click());
    expect(mocked.updateHostSetting).toHaveBeenCalledWith({ efficiencyMode: "turbo" });
  });

  it("点「严格」把 efficiencyMode: strict 交给宿主设置", () => {
    render();
    act(() => option("严格").click());
    expect(mocked.updateHostSetting).toHaveBeenCalledWith({ efficiencyMode: "strict" });
  });

  it("「平稳」就是取值本身，UI 层不发额外的注入指令", () => {
    mocked.efficiencyMode = "turbo";
    render();
    act(() => option("平稳").click());
    expect(mocked.updateHostSetting).toHaveBeenCalledWith({ efficiencyMode: "steady" });
    // 注入逻辑在 host 侧；webview 只发设置补丁，不发任何 prompt / 注入消息。
    for (const call of mocked.send.mock.calls) {
      expect(call[0]).not.toMatchObject({ type: "setHostSettings" });
    }
  });

  it("窄面板降级：外层包裹声明 @max-[360px]:hidden", () => {
    render();
    const wrapper = group().parentElement!;
    expect(wrapper.className).toContain("@max-[360px]:hidden");
  });

  it("hover/聚焦档位说明入口时展示三档 tips，且每档 title 含关键词", () => {
    render();
    // 每档单独的 title：原生 hover 即可看到说明。
    expect(option("平稳").getAttribute("title")).toContain("完整的探索与验证流程");
    expect(option("严格").getAttribute("title")).toContain("以真实证据验证结果");
    expect(option("速推").getAttribute("title")).toContain("优先快速产出");

    // 总说明入口：可访问名 + 聚焦后 tooltip 可见。
    const trigger = container.querySelector<HTMLButtonElement>('button[aria-label="档位说明"]');
    expect(trigger).toBeTruthy();
    act(() => trigger!.focus());
    const tip = document.body.querySelector<HTMLElement>('[role="tooltip"]');
    expect(tip).toBeTruthy();
    expect(tip!.textContent).toContain("完整的探索与验证流程");
    expect(tip!.textContent).toContain("以真实证据验证结果");
    expect(tip!.textContent).toContain("优先快速产出");
  });
});
