import { describe, expect, it } from "vitest";
import { MemoryStore, makeService, inbound, SEED_BASE, seedTask, waitFor, lastTask } from "./qq-service.fixtures.js";
import { QQ_DEFAULT_RETENTION_DAYS } from "../src/qq/service.js";
import { shortTaskId } from "../shared/qq-task.js";


// ---------------------------------------------------------------------------
// 重启恢复
// ---------------------------------------------------------------------------

describe("QqService — 重启恢复", () => {
  it("start() 把非终态任务如实标记为 failed(host_restarted)", async () => {
    const store = new MemoryStore();
    store.records.set(
      "T-seed-run001",
      seedTask("T-seed-run001", "running", {
        pending: { kind: "approval", text: "审批 x", at: 1_000 },
      }),
    );
    store.records.set("T-seed-ok0001", seedTask("T-seed-ok0001", "succeeded"));
    const f = makeService({ store, now: () => 2_000 });
    await f.service.start();

    const interrupted = f.service.getTask("T-seed-run001");
    expect(interrupted?.status).toBe("failed");
    expect(interrupted?.failure?.code).toBe("host_restarted");
    expect(interrupted?.pending).toBeUndefined();
    expect(f.service.getTask("T-seed-ok0001")?.status).toBe("succeeded");
    expect(store.events.some((event) => event.type === "task_interrupted")).toBe(true);
    expect(f.notes.some((line) => line.includes("宿主重启"))).toBe(true);
    expect(shortTaskId(interrupted!.taskId)).toBe("run001");
  });
});

// ---------------------------------------------------------------------------
// listTasks / getTask 投影
// ---------------------------------------------------------------------------

describe("QqService — 看板投影", () => {
  it("listTasks 按 updatedAt 降序并映射结果统计与等待态", async () => {
    const store = new MemoryStore();
    store.records.set(
      "T-seed-old001",
      seedTask("T-seed-old001", "succeeded", {
        createdAt: SEED_BASE,
        updatedAt: SEED_BASE + 10,
        result: {
          stopReason: "end_turn",
          summary: "旧任务",
          changes: [
            { path: "a.ts", additions: 2, deletions: 1 },
            { path: "b.ts", additions: 3, deletions: 0 },
          ],
          artifacts: [],
        },
      }),
    );
    store.records.set(
      "T-seed-new001",
      seedTask("T-seed-new001", "needs_review", {
        createdAt: SEED_BASE,
        updatedAt: SEED_BASE + 20,
        correlation: { branch: "iflow/qq/new" },
        pending: { kind: "approval", text: "审批 run", at: 20 },
      }),
    );
    const f = makeService({ store, now: () => 30 });
    await f.service.start();
    const tasks = f.service.listTasks();
    expect(tasks[0]?.taskId).toBe("T-seed-new001");
    expect(tasks[0]?.branch).toBe("iflow/qq/new");
    expect(tasks[0]?.pending).toEqual({ kind: "approval", summary: "审批 run" });
    const old = tasks.find((task) => task.taskId === "T-seed-old001");
    expect(old?.changes).toBe(2);
    expect(old?.additions).toBe(5);
    expect(old?.deletions).toBe(1);
    expect(old?.stopReason).toBe("end_turn");
  });

  it("getTask 支持完整 id 与唯一短 id，未知返回 null", async () => {
    const store = new MemoryStore();
    store.records.set("T-seed-uuid001", seedTask("T-seed-uuid001", "succeeded"));
    const f = makeService({ store, now: () => 100 });
    await f.service.start();
    expect(f.service.getTask("T-seed-uuid001")?.taskId).toBe("T-seed-uuid001");
    expect(f.service.getTask(shortTaskId("T-seed-uuid001"))?.taskId).toBe("T-seed-uuid001");
    expect(f.service.getTask("nope")).toBeNull();
  });
});

describe("QqService — 归档清理（prune 接线）", () => {
  it("start() 用默认保留天数清理超期终态任务", async () => {
    const old = Date.now() - (QQ_DEFAULT_RETENTION_DAYS + 5) * 24 * 60 * 60 * 1000;
    const store = new MemoryStore();
    store.records.set(
      "T-seed-prune1",
      seedTask("T-seed-prune1", "succeeded", { createdAt: old, updatedAt: old }),
    );
    store.records.set(
      "T-seed-prune2",
      seedTask("T-seed-prune2", "running", { createdAt: old, updatedAt: old }),
    );
    const f = makeService({ store });
    await f.service.start();

    expect(store.pruneCalls).toEqual([QQ_DEFAULT_RETENTION_DAYS]);
    expect(f.service.getTask("T-seed-prune1")).toBeNull();
    // 非终态任务即使超期也不清（start 先 prune 再加载，随后被标成中断失败）。
    expect(f.service.getTask("T-seed-prune2")?.status).toBe("failed");
    expect(store.events.some((event) => event.type === "tasks_pruned")).toBe(true);
  });

  it("taskRetentionDays<=0 时完全关闭清理", async () => {
    const old = Date.now() - (QQ_DEFAULT_RETENTION_DAYS + 5) * 24 * 60 * 60 * 1000;
    const store = new MemoryStore();
    store.records.set(
      "T-seed-prune3",
      seedTask("T-seed-prune3", "succeeded", { createdAt: old, updatedAt: old }),
    );
    const f = makeService({ store, taskRetentionDays: 0 });
    await f.service.start();

    expect(store.pruneCalls).toEqual([]);
    expect(f.service.getTask("T-seed-prune3")).not.toBeNull();
  });
});

describe("QqService — policy 投影与 worktree 落盘", () => {
  it("toUi 回填任务的 remotePolicy，看板 chip 可用", async () => {
    const f = makeService({ config: { remotePolicy: "trusted" } });
    await f.service.handleInboundMessage(inbound({ msgId: "policy-1" }));
    await waitFor(() => f.service.listTasks().length === 1);

    expect(f.service.listTasks()[0]?.policy).toBe("trusted");
  });

  it("派发结果里的 branch / worktreePath 落进任务记录", async () => {
    const f = makeService();
    f.host.dispatchTask = async (input) => {
      f.dispatches.push(input);
      return {
        superSessionId: "super-wt",
        branch: "iflow/qq/wt",
        worktreePath: "/ws/.iflow/super/worktrees/wt",
      };
    };
    await f.service.handleInboundMessage(inbound({ msgId: "wt-1" }));
    await waitFor(() => lastTask(f).resultDeliveredAt !== undefined);

    const task = lastTask(f);
    expect(task.correlation.branch).toBe("iflow/qq/wt");
    expect(task.correlation.worktreePath).toBe("/ws/.iflow/super/worktrees/wt");
  });

  it("旧归档没有 worktreePath 也能正常恢复", async () => {
    const store = new MemoryStore();
    store.records.set(
      "T-seed-oldwt",
      seedTask("T-seed-oldwt", "succeeded", {
        correlation: { superSessionId: "s-old", branch: "iflow/qq/old" },
      }),
    );
    const f = makeService({ store });
    await f.service.start();

    const task = f.service.getTask("T-seed-oldwt");
    expect(task?.correlation.branch).toBe("iflow/qq/old");
    expect(task?.correlation.worktreePath).toBeUndefined();
  });
});
