import { describe, expect, it } from "vitest";
import { MemoryStore, makeService, inbound, SEED_BASE, seedTask, lastTask, startRunningTask } from "./qq-service.fixtures.js";
import { QQ_MAX_TRACKED_PROGRESS_SLOTS } from "../src/qq/service.js";
import { shortTaskId, type QqTask, type QqTaskStatus } from "../shared/qq-task.js";


// ---------------------------------------------------------------------------
// 生命周期与存储层修复（discard 守卫 / 取消失败 / 终态粘性 / prune / 脱敏 /
// 续发与重启补发 / policy 投影 / worktreePath / 单调时钟）
// ---------------------------------------------------------------------------


describe("QqService — discard 守卫", () => {
  it("非终态任务拒绝丢弃，提示先 /qq stop", async () => {
    const f = await startRunningTask({}, "super-guard");
    const taskId = lastTask(f).taskId;

    await f.service.handleInboundMessage(
      inbound({ text: `/qq discard ${shortTaskId(taskId)}` }),
    );

    expect(f.discards).toEqual([]);
    expect(f.delivered.at(-1)?.text).toContain("请先 /qq stop");
    expect(lastTask(f).status).toBe("running");
  });

  it("--force 才强制丢弃，并在回包里写明未提交改动会丢失", async () => {
    const f = await startRunningTask({}, "super-force");
    const taskId = lastTask(f).taskId;

    await f.service.handleInboundMessage(
      inbound({ text: `/qq discard ${shortTaskId(taskId)} --force` }),
    );

    expect(f.discards).toEqual(["super-force"]);
    const reply = f.delivered.at(-1)?.text ?? "";
    expect(reply).toContain("强制丢弃");
    expect(reply).toContain("未提交的改动已随之丢失");
    // 丢弃是独立终态（不是 canceled）：取消 ≠ 产物被处置，看板要能区分。
    const task = lastTask(f);
    expect(task.status).toBe("discarded");
    expect(task.failure).toBeUndefined();
    expect(task.discard?.message).toContain("未提交的改动已随之丢失");
    expect(
      f.store.events.some((event) => event.type === "task_discarded"),
    ).toBe(true);
  });

  it("终态任务不需要 --force 即可丢弃（保留原有行为）", async () => {
    const store = new MemoryStore();
    store.records.set(
      "T-seed-done09",
      seedTask("T-seed-done09", "needs_review", {
        correlation: { superSessionId: "super-done", branch: "iflow/qq/done" },
      }),
    );
    const f = makeService({ store, now: () => 100 });
    await f.service.start();

    await f.service.handleInboundMessage(inbound({ text: "/qq discard done09" }));

    expect(f.discards).toEqual(["super-done"]);
    expect(f.delivered.at(-1)?.text).toContain("工作分支已丢弃");
    // BUG 回归（用户实测：QQ 收到「已丢弃」、看板一动不动）：终态 sticky 会
    // 挡住 commitStatus，旧实现成功后一个字段都不改，投影自然毫无变化。
    const ui = f.service.listTasks()[0];
    expect(ui?.status).toBe("discarded");
    expect(ui?.discardNote).toContain("工作分支已丢弃");
  });

  it("丢弃成功：走公共投影通道刷新一次，看板立即反映", async () => {
    const store = new MemoryStore();
    store.records.set(
      "T-seed-dsc001",
      seedTask("T-seed-dsc001", "succeeded", {
        correlation: { superSessionId: "super-dsc", branch: "iflow/qq/dsc" },
      }),
    );
    let changed = 0;
    const f = makeService({
      store,
      now: () => 100,
      onChanged: () => {
        changed += 1;
      },
    });
    await f.service.start();
    // start() 的重启补发也会刷新投影，这里只数「丢弃」这一次。
    changed = 0;

    await f.service.handleTaskAction("T-seed-dsc001", "discard");

    const task = lastTask(f);
    expect(task.status).toBe("discarded");
    expect(task.discard?.message).toContain("工作分支已丢弃");
    // 失败痕迹（若有）必须被清掉：丢弃成功不该顶着一条陈旧的「执行失败」。
    expect(task.failure).toBeUndefined();
    // 走的是 persist → onChanged 这条公共通道，且恰好一次（不另发私有推送）。
    expect(changed).toBe(1);
    // 归档里也要能读回（重启后看板仍显示已丢弃）。
    expect(store.records.get("T-seed-dsc001")?.status).toBe("discarded");
  });

  it("丢弃被拒：原因写进任务记录（看板可见），不只发 QQ", async () => {
    let changed = 0;
    const f = await startRunningTask(
      {
        onChanged: () => {
          changed += 1;
        },
      },
      "super-refuse",
    );
    const taskId = lastTask(f).taskId;
    changed = 0;

    await f.service.handleTaskAction(taskId, "discard");

    expect(f.discards).toEqual([]);
    const task = lastTask(f);
    expect(task.status).toBe("running");
    expect(task.failure?.code).toBe("discard_refused");
    expect(task.failure?.message).toContain("请先 /qq stop");
    const ui = f.service.listTasks()[0];
    expect(ui?.errorMessage).toContain("丢弃被拒绝");
    // 丢弃是用户动作，不能渲染成「执行失败」。
    expect(ui?.errorMessage).not.toContain("执行失败");
    expect(f.store.events.some((event) => event.type === "task_discard_refused")).toBe(true);
    expect(changed).toBeGreaterThan(0);
  });

  it("宿主丢弃失败：原因写进任务记录，状态不变（不谎称已丢弃）", async () => {
    const store = new MemoryStore();
    store.records.set(
      "T-seed-dscfail",
      seedTask("T-seed-dscfail", "failed", {
        correlation: { superSessionId: "super-dscfail", branch: "iflow/qq/fail" },
      }),
    );
    const f = makeService({ store, now: () => 100 });
    await f.service.start();
    f.host.discardTask = async () => {
      throw new Error("worktree 被占用");
    };

    await f.service.handleTaskAction("T-seed-dscfail", "discard");

    const task = lastTask(f);
    expect(task.status).toBe("failed");
    expect(task.failure?.code).toBe("discard_failed");
    const ui = f.service.listTasks()[0];
    expect(ui?.errorMessage).toContain("丢弃失败");
    expect(ui?.errorMessage).toContain("worktree 被占用");
    expect(f.store.events.some((event) => event.type === "task_discard_failed")).toBe(true);
  });

  it("分支因未合并提交被保留时如实说明（不谎称提交也没了）", async () => {
    const store = new MemoryStore();
    store.records.set(
      "T-seed-keep01",
      seedTask("T-seed-keep01", "needs_review", {
        correlation: { superSessionId: "super-keep", branch: "iflow/qq/keep" },
      }),
    );
    const f = makeService({ store, now: () => SEED_BASE + 10 });
    await f.service.start();
    f.host.discardTask = async () => ({
      ok: true,
      branchKept: true,
      reason: "分支上还有未合并提交",
    });

    await f.service.handleTaskAction("T-seed-keep01", "discard");

    const task = lastTask(f);
    expect(task.status).toBe("discarded");
    expect(task.discard?.branchKept).toBe(true);
    expect(task.discard?.message).toContain("iflow/qq/keep");
    expect(task.discard?.message).toContain("未合并提交");
    const reply = f.delivered.at(-1)?.text ?? "";
    expect(reply).toContain("iflow/qq/keep");
    expect(reply).toContain("保留");
  });
});

describe("QqService — 取消失败不写 canceled", () => {
  it("host.cancelTask 抛错时保持原状态并如实回执", async () => {
    const f = await startRunningTask({}, "super-cancel-fail");
    const taskId = lastTask(f).taskId;
    f.host.cancelTask = async () => {
      throw new Error("宿主取消失败");
    };

    await f.service.handleTaskAction(taskId, "stop");

    const task = lastTask(f);
    expect(task.status).toBe("running");
    expect(task.failure?.code).toBe("cancel_failed");
    expect(task.failure?.message).toContain("宿主取消失败");
    expect(f.delivered.at(-1)?.text).toContain("取消失败");
    expect(f.store.events.some((event) => event.type === "task_cancel_failed")).toBe(true);
    expect(f.store.events.some((event) => event.type === "task_canceled")).toBe(false);
    // 看板用中性措辞，不把它渲染成「执行失败」。
    expect(f.service.listTasks()[0]?.errorMessage).toContain("取消失败");
    expect(f.service.listTasks()[0]?.errorMessage).not.toContain("执行失败");
  });

  it("取消成功时仍按原语义落 canceled", async () => {
    const f = await startRunningTask({}, "super-cancel-ok");
    const taskId = lastTask(f).taskId;

    await f.service.handleTaskAction(taskId, "stop");

    expect(f.cancels).toEqual(["super-cancel-ok"]);
    expect(lastTask(f).status).toBe("canceled");
    expect(f.store.events.some((event) => event.type === "task_canceled")).toBe(true);
  });
});

describe("QqService — commitStatus 终态粘性", () => {
  type CommitStatus = (
    task: QqTask,
    next: QqTaskStatus,
    patch?: Partial<QqTask>,
  ) => Promise<QqTask>;

  it("终态任务的迟到提交（含带 status 的 patch）一律不改写", async () => {
    const store = new MemoryStore();
    store.records.set("T-seed-term01", seedTask("T-seed-term01", "succeeded"));
    const f = makeService({ store, now: () => 100 });
    await f.service.start();
    const internals = f.service as unknown as { commitStatus: CommitStatus };
    const before = f.service.getTask("T-seed-term01")!;

    const returned = await internals.commitStatus(before, "queued", {
      status: "queued" as QqTaskStatus,
      pending: { kind: "approval", text: "迟到", at: 100 },
    });

    expect(returned.status).toBe("succeeded");
    expect(returned.pending).toBeUndefined();
    const stored = lastTask(f);
    expect(stored.status).toBe("succeeded");
    expect(stored.pending).toBeUndefined();
    expect(stored.updatedAt).toBe(before.updatedAt);
  });

  it("空 patch 直接返回，不因为 noop 提交再写一次", async () => {
    const f = await startRunningTask({}, "super-noop");
    const internals = f.service as unknown as { commitStatus: CommitStatus };
    const before = lastTask(f);

    const returned = await internals.commitStatus(before, before.status);

    expect(returned).toBe(before);
    expect(returned.updatedAt).toBe(before.updatedAt);
  });
});

describe("QqService — 安全修复：内存记账与丢弃诚实性", () => {
  it("进度记账表超过上限时淘汰最旧键", async () => {
    const f = makeService();
    const internals = f.service as unknown as {
      progressFingerprints: Map<string, string>;
      trackProgressSlot: (map: Map<string, string>, slot: string, value: string) => void;
    };
    for (let i = 0; i < QQ_MAX_TRACKED_PROGRESS_SLOTS + 10; i += 1) {
      internals.trackProgressSlot(internals.progressFingerprints, `task-${i}:x`, "f");
    }
    expect(internals.progressFingerprints.size).toBe(QQ_MAX_TRACKED_PROGRESS_SLOTS);
  });

  it("任务进入终态时清掉该任务的进度记账键", async () => {
    const f = await startRunningTask({}, "super-cleanup");
    const taskId = lastTask(f).taskId;
    const internals = f.service as unknown as {
      progressFingerprints: Map<string, string>;
    };
    internals.progressFingerprints.set(`${taskId}:progress`, "f");
    await f.service.handleTaskAction(taskId, "stop");
    expect(internals.progressFingerprints.has(`${taskId}:progress`)).toBe(false);
  });

  it("宿主丢弃返回空对象时如实报失败，不谎称已丢弃", async () => {
    const f = await startRunningTask({}, "super-empty-discard");
    const taskId = lastTask(f).taskId;
    f.host.discardTask = async () => ({}) as never;
    await f.service.handleTaskAction(taskId, "discard", undefined, { force: true });
    expect(lastTask(f).status).not.toBe("discarded");
    expect(lastTask(f).failure?.code).toBe("discard_failed");
    expect(f.delivered.at(-1)?.text).toContain("丢弃失败");
  });
});
