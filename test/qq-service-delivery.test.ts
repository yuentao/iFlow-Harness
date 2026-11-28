import { describe, expect, it } from "vitest";
import { MemoryStore, makeService, inbound, seedTask, waitFor, summaryChunks, lastTask } from "./qq-service.fixtures.js";
import { QQ_PROGRESS_REFRESH_MIN_INTERVAL_MS } from "../src/qq/service.js";
import { type QqResultDetail } from "../shared/qq-task.js";


// ---------------------------------------------------------------------------
// 终态映射 / 结果分片
// ---------------------------------------------------------------------------

describe("QqService — 终态与结果回传", () => {
  it("有分支且未开启自动合并 → needs_review，且不调用 mergeTask", async () => {
    const f = makeService({ config: { autoMerge: false } });
    await f.service.handleInboundMessage(inbound({ msgId: "t1" }));
    await waitFor(() => lastTask(f).status === "needs_review");
    expect(f.merges).toHaveLength(0);
    expect(lastTask(f).correlation.branch).toBe("iflow/qq/test");
  });

  it("开启自动合并且合并成功 → succeeded", async () => {
    const f = makeService({ config: { autoMerge: true } });
    await f.service.handleInboundMessage(inbound({ msgId: "t2" }));
    await waitFor(() => lastTask(f).status === "succeeded");
    expect(f.merges).toEqual(["super-1"]);
  });

  it("自动合并失败 → needs_review", async () => {
    const f = makeService({ config: { autoMerge: true } });
    f.host.mergeTask = async (id) => {
      f.merges.push(id);
      return { ok: false, detail: "冲突" };
    };
    await f.service.handleInboundMessage(inbound({ msgId: "t3" }));
    await waitFor(() => lastTask(f).status === "needs_review");
    expect(f.merges).toEqual(["super-1"]);
  });

  it("失败停止原因 → failed，并带可读错误", async () => {
    const f = makeService();
    f.host.dispatchTask = async (input) => {
      f.dispatches.push(input);
      return { superSessionId: "super-fail" };
    };
    f.host.readTaskOutcome = () => ({ summary: "出错", stopReason: "error" });
    await f.service.handleInboundMessage(inbound({ msgId: "t4" }));
    await waitFor(() => lastTask(f).status === "failed");
    expect(f.service.listTasks()[0]?.errorMessage).toContain("error");
  });

  it("读不到结果 → failed(no_outcome)", async () => {
    const f = makeService();
    f.host.dispatchTask = async (input) => {
      f.dispatches.push(input);
      return { superSessionId: "super-null" };
    };
    f.host.readTaskOutcome = () => null;
    await f.service.handleInboundMessage(inbound({ msgId: "t5" }));
    await waitFor(() => lastTask(f).status === "failed");
    expect(f.service.listTasks()[0]?.errorMessage).toContain("没有返回任务结果");
  });

  it("compact 档不回摘要正文；standard 档截断；detailed 档分片且含改动明细", async () => {
    const compact = makeService({ config: { resultDetail: "compact" as QqResultDetail } });
    compact.host.dispatchTask = async (input) => {
      compact.dispatches.push(input);
      return { superSessionId: "d-compact" };
    };
    compact.host.readTaskOutcome = () => ({
      summary: `SECRETBODY-${"甲".repeat(100)}`,
      stopReason: "end_turn",
    });
    await compact.service.handleInboundMessage(inbound({ msgId: "d1" }));
    await waitFor(() => summaryChunks(compact).length > 0);
    expect(summaryChunks(compact).some((text) => text.includes("SECRETBODY"))).toBe(false);

    const standard = makeService({ config: { resultDetail: "standard" } });
    standard.host.dispatchTask = async (input) => {
      standard.dispatches.push(input);
      return { superSessionId: "d-standard" };
    };
    standard.host.readTaskOutcome = () => ({
      summary: `${"乙".repeat(2_000)}TAILTOKEN`,
      stopReason: "end_turn",
    });
    await standard.service.handleInboundMessage(inbound({ msgId: "d2" }));
    await waitFor(() => summaryChunks(standard).length > 0);
    const standardText = summaryChunks(standard).join("\n");
    expect(standardText).toContain("摘要");
    expect(standardText).not.toContain("TAILTOKEN");
    expect(standardText.length).toBeLessThan(3_000);

    const detailed = makeService({ config: { resultDetail: "detailed" as QqResultDetail } });
    detailed.host.dispatchTask = async (input) => {
      detailed.dispatches.push(input);
      return { superSessionId: "d-full" };
    };
    detailed.host.readTaskOutcome = () => ({
      summary: `${"丙".repeat(25_000)}TAILTOKEN`,
      stopReason: "end_turn",
      changes: [{ path: "src/x.ts", additions: 3, deletions: 1 }],
    });
    await detailed.service.handleInboundMessage(inbound({ msgId: "d3" }));
    await waitFor(() => summaryChunks(detailed).length >= 2);
    const chunks = summaryChunks(detailed);
    expect(chunks.every((chunk) => chunk.length <= 12_000)).toBe(true);
    const joined = chunks.join("\n");
    expect(joined).toContain("摘要");
    expect(joined).toContain("改动明细");
    expect(joined).toContain("src/x.ts");
    expect(joined).toContain("TAILTOKEN");
  });
});

// ---------------------------------------------------------------------------
// 终态写回 / 真实耗时 / 结果回包（2026-11-17 用户实测回归）
// ---------------------------------------------------------------------------

describe("QqService — 终态写回与结果回包", () => {
  it("回合结束后写终态、记录真实耗时，并把结果回包一次", async () => {
    let clock = 1_000;
    const f = makeService({ now: () => clock });
    f.host.dispatchTask = async (input) => {
      f.dispatches.push(input);
      clock = 61_000; // 子会话跑了 60 秒
      return { superSessionId: "super-1", branch: "iflow/qq/test" };
    };

    await f.service.handleInboundMessage(inbound({ msgId: "e1" }));
    await waitFor(() => lastTask(f).status === "needs_review");

    const task = lastTask(f);
    // 终态 + 真实耗时：updatedAt 是收尾时刻，不是创建时刻（否则卡片永远 0 秒）。
    expect(task.updatedAt).toBeGreaterThan(task.createdAt);
    expect(task.updatedAt - task.createdAt).toBe(60_000);
    expect(task.resultDeliveredAt).toBe(61_000);
    expect(task.deliveryError).toBeUndefined();

    // 结果只回一次，且是真的结果摘要（不是「已受理」ack）。
    const results = summaryChunks(f);
    expect(results).toHaveLength(1);
    expect(results[0]).toContain("QQ 任务");
    expect(results[0]).toContain("needs_review");
  });

  it("任务每次状态变化都通知宿主刷新投影（onChanged）", async () => {
    const changes: string[] = [];
    const f = makeService({
      onChanged: () => {
        changes.push(lastTask(f).status);
      },
    });

    await f.service.handleInboundMessage(inbound({ msgId: "e2" }));
    await waitFor(() => lastTask(f).status === "needs_review");

    // 至少覆盖 建任务 → 派发 → 运行 → 终态 这几档，否则看板只会停在中途。
    expect(changes).toContain("validated");
    expect(changes).toContain("queued");
    expect(changes).toContain("dispatched");
    expect(changes).toContain("running");
    expect(changes).toContain("needs_review");
  });

  it("被动回复送达失败时退回主动消息，送达后仍记为已回包", async () => {
    const f = makeService({ deliveryRetryDelayMs: 0 });
    f.host.dispatchTask = async (input) => {
      f.dispatches.push(input);
      return { superSessionId: "super-active" };
    };
    const attempts: Array<{ text: string; replyToMsgId?: string }> = [];
    f.host.deliver = async (msg) => {
      attempts.push({ text: msg.text, ...(msg.replyToMsgId ? { replyToMsgId: msg.replyToMsgId } : {}) });
      // 被动回复（带 msg_id）一律失败，模拟回复窗口已过期；主动消息可达。
      return msg.replyToMsgId === undefined ? { ok: true } : { ok: false, retryable: true };
    };

    await f.service.handleInboundMessage(inbound({ msgId: "e3" }));
    await waitFor(() => lastTask(f).resultDeliveredAt !== undefined);

    const resultAttempts = attempts.filter((item) => item.text.includes("QQ 任务"));
    expect(resultAttempts.length).toBeGreaterThanOrEqual(2);
    expect(resultAttempts[0]?.replyToMsgId).toBe("e3");
    expect(resultAttempts.some((item) => item.replyToMsgId === undefined)).toBe(true);
    expect(lastTask(f).deliveryError).toBeUndefined();
  });

  it("结果彻底送不出去时记录 deliveryError 并本地提示，不静默丢弃", async () => {
    const f = makeService({
      config: { resultDetail: "compact" as QqResultDetail },
      deliveryRetryDelayMs: 0,
    });
    f.host.dispatchTask = async (input) => {
      f.dispatches.push(input);
      return { superSessionId: "super-down" };
    };
    f.host.deliver = async () => ({ ok: false, retryable: true });

    await f.service.handleInboundMessage(inbound({ msgId: "e4" }));
    await waitFor(() => Boolean(lastTask(f).deliveryError));

    const task = lastTask(f);
    expect(task.deliveryError).toContain("未能送达");
    // 回包失败不改写任务本身的终态：执行确实结束了，如实区分两件事。
    expect(task.status).toBe("succeeded");
    expect(task.resultDeliveredAt).toBeUndefined();
    expect(f.notes.some((line) => line.includes("未能送达"))).toBe(true);
    // 看板也要看得见（QqTaskUi.errorMessage）。
    expect(f.service.listTasks()[0]?.errorMessage).toContain("未能送达");
  });

  it("执行体没返回摘要时仍回一条如实的兜底说明", async () => {
    const f = makeService();
    f.host.dispatchTask = async (input) => {
      f.dispatches.push(input);
      return { superSessionId: "super-empty" };
    };
    f.host.readTaskOutcome = () => ({ summary: "", stopReason: "end_turn" });

    await f.service.handleInboundMessage(inbound({ msgId: "e5" }));
    await waitFor(() => lastTask(f).resultDeliveredAt !== undefined);

    const text = summaryChunks(f).join("\n");
    expect(text).toContain("QQ 任务");
    expect(text).toContain("未返回摘要内容");
  });

  it("手动刷新不会把已送达的结果重复回包（幂等）", async () => {
    const f = makeService();
    await f.service.handleInboundMessage(inbound({ msgId: "e6" }));
    await waitFor(() => summaryChunks(f).length > 0 && lastTask(f).resultDeliveredAt !== undefined);

    const before = summaryChunks(f).length;
    await f.service.handleTaskAction(lastTask(f).taskId, "refresh");
    await f.service.handleTaskAction(lastTask(f).taskId, "refresh");

    expect(summaryChunks(f)).toHaveLength(before);
  });

  it("宿主重启的中断也回一条通知，不让用户只看到「已受理」", async () => {
    const store = new MemoryStore();
    store.records.set("T-seed-run002", seedTask("T-seed-run002", "running"));
    const f = makeService({ store, now: () => 2_000, deliveryRetryDelayMs: 0 });

    await f.service.start();

    expect(f.delivered.some((item) => item.text.includes("扩展宿主重启而中断"))).toBe(true);
    expect(f.service.getTask("T-seed-run002")?.status).toBe("failed");
  });
});

describe("QqService — 单调时钟", () => {
  it("系统时间回拨不会重置限流窗口", async () => {
    let wall = 1_000_000;
    let mono = 0;
    const f = makeService({
      config: { rateLimitPerMin: 2 },
      now: () => wall,
      monotonicNow: () => mono,
    });

    await f.service.handleInboundMessage(inbound({ msgId: "mono-1" }));
    // 每次消息之间把墙上时钟往回拨 5 分钟；单调时钟仍单调前进。
    wall -= 300_000;
    mono += 1;
    await f.service.handleInboundMessage(inbound({ msgId: "mono-2" }));
    wall -= 300_000;
    mono += 1;
    await f.service.handleInboundMessage(inbound({ msgId: "mono-3" }));

    expect(f.service.listTasks()).toHaveLength(2);
    expect(f.delivered.some((item) => item.text.includes("请求过于频繁"))).toBe(true);
  });
});

// ---------------------------------------------------------------------------
// 刷新去重与待审核诚实化回归（2026-11-17 复核）
// ---------------------------------------------------------------------------

describe("QqService — 指纹成功后才记账", () => {
  it("进度投递失败不记指纹：下次刷新会重试；成功后同指纹不再重发", async () => {
    let clock = 20_000;
    const f = makeService({ now: () => clock, monotonicNow: () => clock });
    let releaseDispatch!: () => void;
    const gate = new Promise<void>((resolve) => {
      releaseDispatch = resolve;
    });
    f.host.dispatchTask = async (input) => {
      f.dispatches.push(input);
      input.task.correlation.superSessionId = "super-fp";
      await gate; // 挂起派发：任务停在 running，finalize 尚未跑
      return { superSessionId: "super-fp" };
    };
    f.host.readTaskOutcome = () => ({ summary: "", status: "running" });
    let failProgress = true;
    f.host.deliver = async (msg) => {
      f.delivered.push({ ...msg });
      if (msg.text.includes("尚未结束")) {
        return failProgress ? { ok: false, retryable: false } : { ok: true };
      }
      return { ok: true };
    };

    await f.service.handleInboundMessage(inbound({ msgId: "e-fp-1" }));
    await waitFor(() => f.dispatches.length === 1 && lastTask(f).status === "running");
    const taskId = lastTask(f).taskId;

    // 第一轮刷新：投递失败（确定性拒绝），失败必须可观测。
    await f.service.handleTaskAction(taskId, "refresh");
    const beforeRetry = f.delivered.filter((m) => m.text.includes("尚未结束"));
    expect(beforeRetry.length).toBeGreaterThan(0);
    expect(f.notes.some((n) => n.includes("仍未送达"))).toBe(true);

    // 投递失败后指纹**没有**被记账（旧实现先记账再投递，失败后同一条进度
    // 被指纹永久挡住、用户永远收不到）：修复后下次刷新立即重试并成功。
    failProgress = false;
    clock += 1;
    await f.service.handleTaskAction(taskId, "refresh");
    const afterRetry = f.delivered.filter((m) => m.text.includes("尚未结束"));
    expect(afterRetry.length).toBeGreaterThan(beforeRetry.length);

    // 成功后指纹才记账：同指纹无论过多久都不再重发。
    clock += QQ_PROGRESS_REFRESH_MIN_INTERVAL_MS + 1;
    await f.service.handleTaskAction(taskId, "refresh");
    expect(f.delivered.filter((m) => m.text.includes("尚未结束"))).toHaveLength(
      afterRetry.length,
    );
    releaseDispatch();
  });
});
