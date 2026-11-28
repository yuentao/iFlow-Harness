/** 恢复状态机的纯逻辑回归：不起 CLI、不碰 store，只验证 (state, event) → (state, next)。 */
import { describe, it, expect } from "vitest";
import {
  createRestoreMachine,
  step,
  type RestoreEvent,
  type RestoreMachineState,
  type RestoreStep,
} from "../shared/restore-machine.js";

function drive(events: readonly RestoreEvent[], from: RestoreMachineState = createRestoreMachine()): RestoreStep {
  let result: RestoreStep = { state: from, next: "stop" };
  for (const event of events) result = step(result.state, event);
  return result;
}

/** 走到「准备就绪、探针尚未开始」的状态。 */
function started(): RestoreMachineState {
  return step(createRestoreMachine(), { type: "RESTORE_REQUEST" }).state;
}

const NORMAL_FLOW: RestoreEvent[] = [
  { type: "RESTORE_REQUEST" },
  { type: "PREPARE_DONE" },
  { type: "PROBE_OK" },
  { type: "LOAD_OK" },
  { type: "TRANSCRIPT_OK" },
  { type: "INDEX_OK" },
  { type: "COMMIT_DONE" },
];

describe("restore-machine · 正常全流程", () => {
  it("Preparing → Probing → Loading → Rebuilding → Indexing → Committing → Settled", () => {
    let state = createRestoreMachine();
    expect(state).toEqual({ phase: "idle", abortRequested: false });

    const expected: Array<{ phase: RestoreMachineState["phase"]; next: RestoreStep["next"] }> = [
      { phase: "preparing", next: "prepare" },
      { phase: "probing", next: "probe" },
      { phase: "loading", next: "load" },
      { phase: "rebuilding", next: "rebuild" },
      { phase: "indexing", next: "index" },
      { phase: "committing", next: "commit" },
      { phase: "settled", next: "done" },
    ];
    for (let i = 0; i < NORMAL_FLOW.length; i += 1) {
      const result = step(state, NORMAL_FLOW[i]!);
      expect(result.state.phase).toBe(expected[i]!.phase);
      expect(result.next).toBe(expected[i]!.next);
      expect(result.state.abortRequested).toBe(false);
      state = result.state;
    }
    // 终态粘性：再来的成功 / 失败 / 请求事件都不改状态。
    for (const event of NORMAL_FLOW) {
      expect(step(state, event)).toEqual({ state, next: "stop" });
    }
  });

  it("过期的 abort 请求（RESTORE_REQUEST 之前）不会放弃后续恢复", () => {
    const stale = step(createRestoreMachine(), { type: "ABORT_REQUEST" });
    expect(stale).toEqual({ state: createRestoreMachine(), next: "stop" });
    expect(drive(NORMAL_FLOW).state.phase).toBe("settled");
  });
});

describe("restore-machine · CP1–CP4 四个放弃点", () => {
  const cases: Array<{ name: string; setup: RestoreEvent[]; cp: RestoreEvent }> = [
    { name: "CP1 (probe 后)", setup: [{ type: "PREPARE_DONE" }], cp: { type: "PROBE_OK" } },
    {
      name: "CP2 (load 后)",
      setup: [{ type: "PREPARE_DONE" }, { type: "PROBE_OK" }],
      cp: { type: "LOAD_OK" },
    },
    {
      name: "CP3 (transcript 后)",
      setup: [
        { type: "PREPARE_DONE" },
        { type: "PROBE_OK" },
        { type: "LOAD_OK" },
      ],
      cp: { type: "TRANSCRIPT_OK" },
    },
    {
      name: "CP4 (checkpoint index 后)",
      setup: [
        { type: "PREPARE_DONE" },
        { type: "PROBE_OK" },
        { type: "LOAD_OK" },
        { type: "TRANSCRIPT_OK" },
      ],
      cp: { type: "INDEX_OK" },
    },
  ];

  it.each(cases)("$name：abort 请求在边界处变成 Abandoned，且终态粘性", ({ setup, cp }) => {
    const before = drive([{ type: "RESTORE_REQUEST" }, ...setup]).state;
    // ABORT_REQUEST 只记意图，不改阶段；真正判定发生在 CP 边界事件上。
    const requested = step(before, { type: "ABORT_REQUEST" });
    expect(requested.state.phase).toBe(before.phase);
    expect(requested.state.abortRequested).toBe(true);
    expect(requested.next).toBe("stop");

    const abandoned = step(requested.state, cp);
    expect(abandoned.state.phase).toBe("abandoned");
    expect(abandoned.state.abortRequested).toBe(false);
    expect(abandoned.next).toBe("abandon");
    // 放弃后不能再提交、不能再次放弃。
    expect(step(abandoned.state, { type: "COMMIT_DONE" })).toEqual({ state: abandoned.state, next: "stop" });
    expect(step(abandoned.state, { type: "ABORT_REQUEST" })).toEqual({ state: abandoned.state, next: "stop" });
  });

  it("preparing 期间的 abort 会被记住，到 CP1 才生效", () => {
    const preparing = started();
    const requested = step(preparing, { type: "ABORT_REQUEST" }).state;
    const probing = step(requested, { type: "PREPARE_DONE" });
    expect(probing.state.phase).toBe("probing");
    expect(probing.state.abortRequested).toBe(true);
    expect(step(probing.state, { type: "PROBE_OK" }).next).toBe("abandon");
  });

  it("四个 CP 之间没有 abort 时各阶段照常推进", () => {
    const result = drive(NORMAL_FLOW.slice(0, -1));
    expect(result.state.phase).toBe("committing");
    expect(result.next).toBe("commit");
  });
});

describe("restore-machine · 失败 / DISPOSE / 非法转移", () => {
  it("FAIL 从任意活动阶段进入 failed，且不再接受后续事件", () => {
    for (const prefix of [NORMAL_FLOW.slice(0, 1), NORMAL_FLOW.slice(0, 3), NORMAL_FLOW.slice(0, 6)]) {
      const active = drive(prefix).state;
      const failed = step(active, { type: "FAIL" });
      expect(failed.state.phase).toBe("failed");
      expect(failed.next).toBe("fail");
      for (const event of NORMAL_FLOW) {
        expect(step(failed.state, event)).toEqual({ state: failed.state, next: "stop" });
      }
    }
    // idle / 终态上的 FAIL 是 no-op。
    expect(step(createRestoreMachine(), { type: "FAIL" })).toEqual({ state: createRestoreMachine(), next: "stop" });
  });

  it("DISPOSE 从 idle 与活动阶段都进入 disposed，且不可复活", () => {
    for (const from of [createRestoreMachine(), drive(NORMAL_FLOW.slice(0, 5)).state]) {
      const disposed = step(from, { type: "DISPOSE" });
      expect(disposed.state.phase).toBe("disposed");
      expect(disposed.state.abortRequested).toBe(false);
      expect(disposed.next).toBe("stop");
      expect(step(disposed.state, { type: "RESTORE_REQUEST" })).toEqual({ state: disposed.state, next: "stop" });
      expect(step(disposed.state, { type: "PROBE_OK" })).toEqual({ state: disposed.state, next: "stop" });
      expect(step(disposed.state, { type: "DISPOSE" })).toEqual({ state: disposed.state, next: "stop" });
    }
  });

  it("Committing 之后 ABORT 不得变成 Abandoned（已提交、无回滚）", () => {
    const committing = drive(NORMAL_FLOW.slice(0, -1)).state;
    const ignored = step(committing, { type: "ABORT_REQUEST" });
    expect(ignored.state).toEqual(committing);
    expect(ignored.state.abortRequested).toBe(false);
    expect(ignored.next).toBe("stop");
    const settled = step(ignored.state, { type: "COMMIT_DONE" });
    expect(settled.state.phase).toBe("settled");
    expect(settled.next).toBe("done");
    expect(step(settled.state, { type: "ABORT_REQUEST" }).state.phase).toBe("settled");
  });

  it("乱序 / 重复事件均为 no-op，不伪造副作用", () => {
    const idle = createRestoreMachine();
    expect(step(idle, { type: "PROBE_OK" })).toEqual({ state: idle, next: "stop" });
    expect(step(idle, { type: "COMMIT_DONE" })).toEqual({ state: idle, next: "stop" });

    const preparing = started();
    expect(step(preparing, { type: "RESTORE_REQUEST" })).toEqual({ state: preparing, next: "stop" });
    expect(step(preparing, { type: "PROBE_OK" })).toEqual({ state: preparing, next: "stop" });

    const probing = drive(NORMAL_FLOW.slice(0, 2)).state;
    expect(step(probing, { type: "LOAD_OK" })).toEqual({ state: probing, next: "stop" });
    expect(step(probing, { type: "COMMIT_DONE" })).toEqual({ state: probing, next: "stop" });
  });
});
