import { describe, expect, it } from "vitest";
import { MemoryStore, makeService, inbound, SEED_BASE, seedTask, waitFor, lastTask } from "./qq-service.fixtures.js";
import { QQ_PROGRESS_REFRESH_MIN_INTERVAL_MS, QQ_RESULT_CHANGED_WHILE_DELIVERING, QQ_RESULT_RESTORE_RETRY_MS, QQ_RESULT_UNDELIVERED, fingerprintChunks, qqTaskProjectionChanged } from "../src/qq/service.js";
import { shortTaskId, type QqTask } from "../shared/qq-task.js";


// ---------------------------------------------------------------------------
// 回包可靠性缺口回归（2026-11-17）
// ---------------------------------------------------------------------------

describe("QqService — 回包可靠性缺口回归", () => {
  it("运行中刷新只回进度、不写中间 result，终态结果仍能送达且只送一次", async () => {
    let releaseDispatch!: () => void;
    const gate = new Promise<void>((resolve) => {
      releaseDispatch = resolve;
    });
    const f = makeService();
    f.host.dispatchTask = async (input) => {
      f.dispatches.push(input);
      // 模拟 panel-host：spawnTask 后同步回填 correlation，再等待收尾。
      // （service 层要等 dispatchTask resolve 才写 correlated，回填必须发生在
      // 挂起之前，否则运行中刷新读不到 superSessionId。）
      input.task.correlation.superSessionId = "super-refresh-run";
      await gate; // 挂起派发：任务停在 running，finalize 尚未跑
      return { superSessionId: "super-refresh-run" };
    };
    // 运行中：没有 stopReason、没有摘要 —— 旧实现会拿占位文案 + 缺省 end_turn
    // 把「中间结果」写进幂等锚点，永久抑制真正的终态回包。
    f.host.readTaskOutcome = () => ({ summary: "", status: "running" });

    await f.service.handleInboundMessage(inbound({ msgId: "e-rr-1" }));
    await waitFor(() => f.dispatches.length === 1 && lastTask(f).status === "running");

    // 运行中刷新：只回一句进度，不写 result / 锚点。
    await f.service.handleTaskAction(lastTask(f).taskId, "refresh");
    const duringRun = lastTask(f);
    expect(duringRun.result).toBeUndefined();
    expect(duringRun.resultDeliveredAt).toBeUndefined();
    expect(duringRun.resultDeliveredChunks).toBeUndefined();
    const progress = f.delivered.filter((item) => item.text.includes("尚未结束"));
    expect(progress).toHaveLength(1);
    expect(progress[0]!.text).toContain("running");
    // 中间 result 不污染看板：没有伪造的 stopReason。
    expect(f.service.listTasks()[0]?.stopReason).toBeUndefined();

    // 子会话真正收尾：finalize 应送达终态结果（刷新不抑制它）。
    f.host.readTaskOutcome = () => ({
      summary: "真的改好了，附上验证结果。",
      status: "completed",
      stopReason: "end_turn",
    });
    releaseDispatch();
    await waitFor(() => lastTask(f).status === "succeeded");

    const done = lastTask(f);
    expect(done.result?.summary).toBe("真的改好了，附上验证结果。");
    expect(done.resultDeliveredAt).toBeDefined();
    const finalResults = f.delivered.filter((item) => item.text.includes("真的改好了"));
    expect(finalResults).toHaveLength(1);
  });

  it("投递进行中并发刷新不重复发送（在飞标记复用同一次投递）", async () => {
    let releaseDelivery!: () => void;
    const gate = new Promise<void>((resolve) => {
      releaseDelivery = resolve;
    });
    const f = makeService();
    const delivered: string[] = [];
    let resultGating = false;
    f.host.deliver = async (msg) => {
      delivered.push(msg.text);
      // 只对结果摘要的投递挂起，模拟平台慢响应（锚点要等全部片发完才落盘）。
      if (msg.text.includes("QQ 任务") && !resultGating) {
        resultGating = true;
        await gate;
      }
      return { ok: true };
    };
    f.host.dispatchTask = async (input) => {
      f.dispatches.push(input);
      return { superSessionId: "super-race" };
    };
    f.host.readTaskOutcome = () => ({
      summary: "并发刷新不该造成二次投递",
      status: "completed",
      stopReason: "end_turn",
    });

    const main = f.service.handleInboundMessage(inbound({ msgId: "e-race-1" }));
    await waitFor(() => delivered.some((text) => text.includes("QQ 任务")));

    // 投递进行中并发触发刷新：读到的 resultDeliveredAt 还是 undefined。
    const refresh = f.service.handleTaskAction(lastTask(f).taskId, "refresh");
    releaseDelivery();
    await Promise.all([main, refresh]);

    const results = delivered.filter((text) => text.includes("QQ 任务"));
    expect(results).toHaveLength(1);
    expect(lastTask(f).resultDeliveredAt).toBeDefined();
  });

  it("同一逻辑消息的重试复用同一 dedupeKey；不同逻辑投递使用不同 key", async () => {
    const f = makeService({ deliveryRetryDelayMs: 0 });
    const passiveKeys: Array<string | undefined> = [];
    // 被动回复与主动消息全部失败（可重试）→ 每个逻辑投递会烧满 3 次 attempt。
    f.host.deliver = async (msg) => {
      if (msg.replyToMsgId !== undefined && msg.dedupeKey !== undefined) {
        passiveKeys.push(msg.dedupeKey);
      }
      return { ok: false, retryable: true };
    };
    f.host.dispatchTask = async (input) => {
      f.dispatches.push(input);
      return { superSessionId: `super-${f.dispatches.length}` };
    };
    f.host.readTaskOutcome = () => ({
      summary: "重试去重键验证",
      status: "completed",
      stopReason: "end_turn",
    });

    await f.service.handleInboundMessage(inbound({ msgId: "e-key-1" }));
    await waitFor(() => Boolean(lastTask(f).deliveryError));
    const firstResultKeys = passiveKeys.splice(0);

    // 同一逻辑消息的 3 次 attempt 必须全部复用同一个 key（adapter 据此复用
    // 同一个 msg_seq，平台按 (msg_id, msg_seq) 去重）。
    expect(firstResultKeys.length).toBeGreaterThan(0);
    const uniqueInFirst = new Set(firstResultKeys);
    expect(uniqueInFirst.size).toBe(1);

    // 第二条任务的结果投递是新的逻辑消息：key 必须与第一条不同。
    await f.service.handleInboundMessage(inbound({ msgId: "e-key-2" }));
    await waitFor(() => passiveKeys.length > 0);
    expect(new Set(passiveKeys).size).toBe(1);
    expect(passiveKeys[0]).not.toBe(firstResultKeys[0]);
  });

  it("retryable:false 的确定性拒绝不重试，直接走兜底/记录", async () => {
    const f = makeService({ deliveryRetryDelayMs: 0 });
    const attempts: string[] = [];
    f.host.deliver = async (msg) => {
      attempts.push(msg.text);
      return { ok: false, retryable: false }; // 4xx 类确定性拒绝
    };
    f.host.dispatchTask = async (input) => {
      f.dispatches.push(input);
      return { superSessionId: "super-reject" };
    };
    f.host.readTaskOutcome = () => ({
      summary: "确定性拒绝验证",
      status: "completed",
      stopReason: "end_turn",
    });

    await f.service.handleInboundMessage(inbound({ msgId: "e-rej-1" }));
    await waitFor(() => Boolean(lastTask(f).deliveryError));

    // 每次 attempt 只做「被动力 → 主动力兜底」各一次，且断言拒绝后不再重试：
    // 3 次重试窗口一次都没被烧（结果投递恰 1 次被动 + 1 次主动兜底）。
    const resultAttempts = attempts.filter((text) => text.includes("QQ 任务"));
    expect(resultAttempts).toHaveLength(2);
    expect(lastTask(f).status).toBe("succeeded");
    expect(lastTask(f).resultDeliveredAt).toBeUndefined();
  });

  it("执行失败与回包失败同时可见（errorMessage 拼接，不互斥覆盖）", async () => {
    const f = makeService({ deliveryRetryDelayMs: 0 });
    f.host.deliver = async () => ({ ok: false, retryable: true });
    f.host.dispatchTask = async (input) => {
      f.dispatches.push(input);
      return { superSessionId: "super-both" };
    };
    f.host.readTaskOutcome = () => ({
      summary: "",
      status: "failed",
      stopReason: "error",
    });

    await f.service.handleInboundMessage(inbound({ msgId: "e-both-1" }));
    await waitFor(() => lastTask(f).status === "failed");
    await waitFor(() => Boolean(lastTask(f).deliveryError));

    const ui = f.service.listTasks()[0]!;
    expect(ui.errorMessage).toContain("执行失败");
    expect(ui.errorMessage).toContain("执行结束：error");
    expect(ui.errorMessage).toContain("回包失败");
    expect(f.service.getTask(lastTask(f).taskId)?.failure?.message).toContain("执行结束：error");
  });

  describe("persist 去重（关键字段集合比较）", () => {
    it("字段等价的重复记录不推快照；仅 pending 变化会推一次", () => {
      const base = seedTask("T-proj-1", "running", {
        pending: { kind: "approval", text: "等待审批", at: 1 },
        result: {
          stopReason: "end_turn",
          summary: "汇总",
          changes: [],
          artifacts: [],
        },
        correlation: { superSessionId: "super-p" },
      });
      // 同一记录重复 persist（spread 重建、字段等价）：不推快照。
      expect(qqTaskProjectionChanged(base, { ...base })).toBe(false);
      expect(qqTaskProjectionChanged(base, { ...base, pending: { ...base.pending! } })).toBe(false);
      // 仅 pending 变化（updatedAt / status 都不变）：必须推一次。
      expect(qqTaskProjectionChanged(base, { ...base, pending: undefined })).toBe(true);
    });

    it("result / failure / correlation / 回包锚点任一变化都会推快照", () => {
      const base = seedTask("T-proj-2", "running");
      const result2 = {
        stopReason: "end_turn",
        summary: "新结果",
        changes: [],
        artifacts: [],
      };
      expect(qqTaskProjectionChanged(base, { ...base, result: result2 })).toBe(true);
      expect(
        qqTaskProjectionChanged(base, { ...base, failure: { code: "x", message: "y" } }),
      ).toBe(true);
      expect(
        qqTaskProjectionChanged(base, { ...base, correlation: { superSessionId: "s" } }),
      ).toBe(true);
      expect(qqTaskProjectionChanged(base, { ...base, resultDeliveredAt: 9 })).toBe(true);
      expect(qqTaskProjectionChanged(base, { ...base, deliveryError: "boom" })).toBe(true);
      expect(
        qqTaskProjectionChanged(base, {
          ...base,
          resultDeliveredChunks: { count: 1, fingerprint: "f" },
        }),
      ).toBe(true);
      expect(qqTaskProjectionChanged(base, { ...base, status: "succeeded" })).toBe(true);
      expect(qqTaskProjectionChanged(base, { ...base, updatedAt: 9_999 })).toBe(true);
    });

    it("fingerprintChunks：任一片文本变化都改变指纹，片数也参与", () => {
      const chunks = ["第一片", "第二片"];
      const fingerprint = fingerprintChunks(chunks);
      expect(fingerprintChunks([...chunks])).toBe(fingerprint);
      expect(fingerprintChunks(["第一片改", "第二片"])).not.toBe(fingerprint);
      expect(fingerprintChunks(["第一片"])).not.toBe(fingerprint);
    });

    it("重试不会因内容不变重复推快照（同一份结果的重复 persist 是 noop）", () => {
      const base = seedTask("T-proj-3", "succeeded", {
        result: { stopReason: "end_turn", summary: "s", changes: [], artifacts: [] },
        resultDeliveredAt: 100,
      });
      const rebuilt: QqTask = JSON.parse(JSON.stringify(base)) as QqTask;
      // 落盘再读回（store 深拷贝）后内容等价：重复 persist 不该再推快照。
      expect(qqTaskProjectionChanged(base, rebuilt)).toBe(false);
    });
  });

  it("执行体确认取消的超流体收成 canceled 终态（与 /qq stop 对齐，不再记 failed）", async () => {
    const f = makeService();
    f.host.dispatchTask = async (input) => {
      f.dispatches.push(input);
      return { superSessionId: "super-cancel" };
    };
    f.host.readTaskOutcome = () => ({
      summary: "",
      status: "cancelled",
      // 英式拼写也要归一成 canceled：旧实现只匹配 "canceled"，"cancelled"
      // 会落进 isFailureStopReason → failed。
      stopReason: "cancelled",
    });

    await f.service.handleInboundMessage(inbound({ msgId: "e-cancel-1" }));
    await waitFor(() => lastTask(f).status === "canceled");

    const task = lastTask(f);
    expect(task.status).toBe("canceled");
    expect(task.failure?.code).toBe("agent_canceled");
    const ui = f.service.listTasks()[0]!;
    expect(ui.status).toBe("canceled");
    // 取消是用户主动动作：看板不借用「执行失败」前缀。
    expect(ui.errorMessage).toContain("已取消");
    expect(ui.errorMessage).not.toContain("执行失败");
    // 摘要同样中性：不再出现「失败 agent_canceled」与「执行结束」。
    const sent = f.delivered.map((item) => item.text).join("\n");
    expect(sent).toContain("取消");
    expect(sent).not.toContain("执行失败");
    expect(sent).not.toContain("执行结束");
  });

  it("多片结果中途失败后从下一片续发，不重发已送达片", async () => {
    const f = makeService({
      config: { resultDetail: "full" },
      deliveryRetryDelayMs: 0,
    });
    f.host.dispatchTask = async (input) => {
      f.dispatches.push(input);
      return { superSessionId: "super-partial" };
    };
    // full 档档位期望预算 12000 字符（实际被 QQ_CHUNK_MAX_CHARS 收紧到
    // 3000 码点）：造超长摘要强制 chunkQqText 分片。
    const longSummary = Array.from(
      { length: 150 },
      (_, i) => `第 ${i} 项：${"摘要正文填充内容。".repeat(9)}`,
    ).join("\n");
    f.host.readTaskOutcome = () => ({
      summary: longSummary,
      status: "completed",
      stopReason: "end_turn",
    });

    const deliveredTexts: string[] = [];
    let firstRound = true;
    f.host.deliver = async (msg) => {
      deliveredTexts.push(msg.text);
      if (msg.text.startsWith("已受理任务")) return { ok: true }; // ack 不参与分片
      if (!firstRound) return { ok: true };
      // 第一轮：第一片（以「QQ 任务」开头）成功送达，续片一律失败。
      if (msg.text.startsWith("QQ 任务")) return { ok: true };
      return { ok: false, retryable: true };
    };

    await f.service.handleInboundMessage(inbound({ msgId: "e-part-1" }));
    await waitFor(() => Boolean(lastTask(f).deliveryError));

    const failed = lastTask(f);
    expect(failed.deliveryError).toContain("已送达 1/");
    // 尾片失败诚实化：剩余片明确归因「主动消息不可用」，并给出 /qq result
    // 的补救路径 —— 不静默、不虚报整体成功。
    expect(failed.deliveryError).toContain("主动消息不可用");
    expect(failed.deliveryError).toContain("/qq result");
    expect(failed.resultDeliveredChunks?.count).toBe(1);
    expect(failed.resultDeliveredAt).toBeUndefined();

    // 第二轮（手动刷新）：指纹一致 → 跳过已送达的第一片，从第二片续发。
    const firstRoundCount = deliveredTexts.length;
    firstRound = false;
    f.host.deliver = async (msg) => {
      deliveredTexts.push(msg.text);
      return { ok: true };
    };
    await f.service.handleTaskAction(failed.taskId, "refresh");
    await waitFor(() => lastTask(f).resultDeliveredAt !== undefined);

    const secondRound = deliveredTexts.slice(firstRoundCount);
    // 第一片没有重发，且续发的片全部成功送达。
    expect(secondRound.some((text) => text.startsWith("QQ 任务"))).toBe(false);
    expect(secondRound.length).toBeGreaterThan(0);
    expect(lastTask(f).resultDeliveredChunks).toBeUndefined();
    expect(lastTask(f).deliveryError).toBeUndefined();
  });

  it("连续 5 次运行中刷新只消耗 1 条被动回复，终态结果仍能送达", async () => {
    let clock = 10_000;
    let releaseDispatch!: () => void;
    const gate = new Promise<void>((resolve) => {
      releaseDispatch = resolve;
    });
    const f = makeService({ now: () => clock, monotonicNow: () => clock });
    f.host.dispatchTask = async (input) => {
      f.dispatches.push(input);
      input.task.correlation.superSessionId = "super-throttle";
      await gate; // 挂起派发：任务停在 running
      return { superSessionId: "super-throttle" };
    };
    f.host.readTaskOutcome = () => ({ summary: "", status: "running" });

    await f.service.handleInboundMessage(inbound({ msgId: "e-throttle-1" }));
    await waitFor(() => f.dispatches.length === 1 && lastTask(f).status === "running");
    const taskId = lastTask(f).taskId;

    for (let i = 0; i < 5; i += 1) {
      clock += 1; // 5 次点击都落在最小间隔内
      await f.service.handleTaskAction(taskId, "refresh");
    }
    const progress = f.delivered.filter((item) => item.text.includes("尚未结束"));
    // 只有 1 条进度消息，且复用稳定 dedupeKey —— adapter 据此复用同一个
    // msg_seq，平台按 (msg_id, msg_seq) 去重，不会把终态结果的配额烧光。
    // key 由「progress:<taskId>:<最终文本指纹>」构成（指纹见 fingerprintText）。
    expect(progress).toHaveLength(1);
    expect(progress[0]?.dedupeKey?.startsWith(`progress:${taskId}:`)).toBe(true);
    // 节流命中不能再是「点了没反应」：本地必须给一次性回执（且不刷屏）。
    const receipts = f.notes.filter((note) => note.includes("已刷新"));
    expect(receipts).toHaveLength(1);
    expect(receipts[0]).toContain(shortTaskId(taskId));

    // dedupeKey 的 TTL 是 10 分钟：过期后 adapter 会重新分配 seq，同一 key
    // 会被平台当成新消息 —— 同指纹必须由服务侧挡住，无论过了多久都不重发。
    clock += 10 * 60_000 + 1;
    await f.service.handleTaskAction(taskId, "refresh");
    expect(f.delivered.filter((item) => item.text.includes("尚未结束"))).toHaveLength(1);

    // 指纹变化（执行体状态变了）才允许再发一条进度。
    f.host.readTaskOutcome = () => ({ summary: "", status: "waiting_approval" });
    clock += QQ_PROGRESS_REFRESH_MIN_INTERVAL_MS + 1;
    await f.service.handleTaskAction(taskId, "refresh");
    const updated = f.delivered.filter((item) => item.text.includes("尚未结束"));
    expect(updated).toHaveLength(2);
    expect(updated[1]!.text).toContain("waiting_approval");
    expect(updated[1]!.dedupeKey).not.toBe(progress[0]?.dedupeKey);

    // 终态结果仍能送达。
    f.host.readTaskOutcome = () => ({
      summary: "终态结果到达",
      status: "completed",
      stopReason: "end_turn",
    });
    releaseDispatch();
    await waitFor(() => lastTask(f).resultDeliveredAt !== undefined);
    expect(f.delivered.some((item) => item.text.includes("终态结果到达"))).toBe(true);
  });

  it("投递窗口内 result 被改写时不写送达锚点，下次刷新重投新内容", async () => {
    let releaseDelivery!: () => void;
    const gate = new Promise<void>((resolve) => {
      releaseDelivery = resolve;
    });
    let gated = false;
    const f = makeService();
    f.host.deliver = async (msg) => {
      f.delivered.push({ ...msg });
      if (!gated && msg.text.includes("第一版结果")) {
        gated = true;
        await gate; // 模拟平台慢响应
      }
      return { ok: true };
    };
    f.host.dispatchTask = async (input) => {
      f.dispatches.push(input);
      return { superSessionId: "super-rewrite" };
    };
    f.host.readTaskOutcome = () => ({
      summary: "第一版结果",
      status: "completed",
      stopReason: "end_turn",
    });

    const main = f.service.handleInboundMessage(inbound({ msgId: "e-rewrite-1" }));
    await waitFor(() => gated);
    const taskId = lastTask(f).taskId;

    // 投递还在飞时结果被刷新改写：旧内容的成功回包不能把新内容标成已送达。
    f.host.readTaskOutcome = () => ({
      summary: "第二版结果（更新）",
      status: "completed",
      stopReason: "end_turn",
    });
    const refresh = f.service.handleTaskAction(taskId, "refresh");
    releaseDelivery();
    await Promise.all([main, refresh]);

    const stale = lastTask(f);
    expect(stale.result?.summary).toBe("第二版结果（更新）");
    expect(stale.resultDeliveredAt).toBeUndefined();
    expect(stale.deliveryError).toContain(QQ_RESULT_CHANGED_WHILE_DELIVERING);

    // 下一次刷新重投新内容并补上锚点。
    await f.service.handleTaskAction(taskId, "refresh");
    await waitFor(() => lastTask(f).resultDeliveredAt !== undefined);
    expect(f.delivered.some((item) => item.text.includes("第二版结果"))).toBe(true);
  });

  it("重启后补发终态但未送达的结果；已送达的不重发", async () => {
    const store = new MemoryStore();
    store.records.set(
      "T-seed-un00001",
      seedTask("T-seed-un00001", "succeeded", {
        createdAt: SEED_BASE,
        updatedAt: SEED_BASE,
        result: { stopReason: "end_turn", summary: "重启补发的摘要", changes: [], artifacts: [] },
      }),
    );
    store.records.set(
      "T-seed-de00002",
      seedTask("T-seed-de00002", "succeeded", {
        createdAt: SEED_BASE,
        updatedAt: SEED_BASE,
        result: { stopReason: "end_turn", summary: "已经送达过的摘要", changes: [], artifacts: [] },
        resultDeliveredAt: 2_000,
      }),
    );
    const f = makeService({ store, now: () => 100_000, deliveryRetryDelayMs: 0 });

    await f.service.start();

    const texts = f.delivered.map((item) => item.text).join("\n");
    expect(texts).toContain("重启补发的摘要");
    expect(texts).not.toContain("已经送达过的摘要");
    expect(f.service.getTask("T-seed-un00001")?.resultDeliveredAt).toBeDefined();
    expect(f.service.getTask("T-seed-de00002")?.resultDeliveredAt).toBe(2_000);
  });

  it("重启补发受最小间隔节流：刚失败过的任务不会每次开窗都重试", async () => {
    const store = new MemoryStore();
    store.records.set(
      "T-seed-un00003",
      seedTask("T-seed-un00003", "succeeded", {
        createdAt: SEED_BASE,
        updatedAt: SEED_BASE,
        result: { stopReason: "end_turn", summary: "上次没送达的摘要", changes: [], artifacts: [] },
        deliveryError: QQ_RESULT_UNDELIVERED,
        resultDeliveryAttemptAt: 2_000,
      }),
    );
    const f = makeService({
      store,
      now: () => 2_000 + Math.floor(QQ_RESULT_RESTORE_RETRY_MS / 2),
      deliveryRetryDelayMs: 0,
    });

    await f.service.start();

    expect(f.delivered).toHaveLength(0);
    expect(f.service.getTask("T-seed-un00003")?.resultDeliveredAt).toBeUndefined();
  });
});

describe("QqService — 续发分片与重启补发绕开 (msg_id, seq) 去重", () => {
  const longSummary = Array.from(
    { length: 150 },
    (_, i) => `第 ${i} 项：${"摘要正文填充内容。".repeat(9)}`,
  ).join("\n");

  it("多片结果的续发分片走主动消息（不带 msg_id），首片仍是被动回复", async () => {
    const f = makeService({ config: { resultDetail: "full" }, deliveryRetryDelayMs: 0 });
    f.host.dispatchTask = async (input) => {
      f.dispatches.push(input);
      return { superSessionId: "super-chunks" };
    };
    f.host.readTaskOutcome = () => ({
      summary: longSummary,
      status: "completed",
      stopReason: "end_turn",
    });

    await f.service.handleInboundMessage(inbound({ msgId: "chunk-1" }));
    await waitFor(() => lastTask(f).resultDeliveredAt !== undefined);

    const resultMessages = f.delivered.filter(
      (item) => !item.text.startsWith("已受理任务"),
    );
    expect(resultMessages.length).toBeGreaterThan(1);
    expect(resultMessages[0]?.replyToMsgId).toBe("chunk-1");
    for (const message of resultMessages.slice(1)) {
      expect(message.replyToMsgId).toBeUndefined();
    }
  });

  it("重启补发终态结果整份走主动消息", async () => {
    const store = new MemoryStore();
    store.records.set(
      "T-seed-retry1",
      seedTask("T-seed-retry1", "succeeded", {
        updatedAt: Date.now(),
        result: {
          stopReason: "end_turn",
          summary: "补偿结果正文",
          changes: [],
          artifacts: [],
        },
      }),
    );
    const f = makeService({ store, deliveryRetryDelayMs: 0 });
    await f.service.start();

    const results = f.delivered.filter((item) => item.text.includes("补偿结果正文"));
    expect(results).toHaveLength(1);
    expect(results[0]?.replyToMsgId).toBeUndefined();
    expect(lastTask(f).resultDeliveredAt).toBeTypeOf("number");
  });
});
