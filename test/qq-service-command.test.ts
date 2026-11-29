import { describe, expect, it } from "vitest";
import { MemoryStore, makeService, inbound, SEED_BASE, seedTask, waitFor, lastTask } from "./qq-service.fixtures.js";
import { shortTaskId } from "../shared/qq-task.js";


// ---------------------------------------------------------------------------
// 命令处理
// ---------------------------------------------------------------------------

describe("QqService — 命令处理", () => {
  it("help 返回命令清单", async () => {
    const f = makeService();
    await f.service.handleInboundMessage(inbound({ text: "/qq help" }));
    expect(f.delivered[0]?.text).toContain("QQ 远程任务命令");
    expect(f.delivered[0]?.text).toContain("approve <任务编号> [验证码]");
  });

  it("未知子命令回可读错误", async () => {
    const f = makeService();
    await f.service.handleInboundMessage(inbound({ text: "/qq frobnicate" }));
    expect(f.delivered[0]?.text).toContain("未知子命令");
  });

  it("status 无编号时只回最近 5 条，并按 updatedAt 倒序", async () => {
    const store = new MemoryStore();
    for (let i = 1; i <= 6; i += 1) {
      const id = `T-seed-00000${i}`;
      store.records.set(
        id,
        seedTask(id, "succeeded", {
          createdAt: SEED_BASE + i,
          updatedAt: SEED_BASE + i,
          // 已送达：start() 的重启补发不该在这里插一条结果摘要（本用例只测列表）。
          resultDeliveredAt: SEED_BASE + i,
          payload: { prompt: `任务${i}`, attachments: [], contexts: [] },
        }),
      );
    }
    const f = makeService({ store, now: () => 100 });
    await f.service.start();
    await f.service.handleInboundMessage(inbound({ text: "/qq status" }));
    const text = f.delivered[0]?.text ?? "";
    expect(text).toContain("000006");
    expect(text).toContain("000002");
    expect(text).not.toContain("000001");
  });

  it("短 id 唯一命中生效，多命中回歧义，未知回未找到", async () => {
    const store = new MemoryStore();
    store.records.set("T-seed-abc123", seedTask("T-seed-abc123", "succeeded"));
    store.records.set("T-seed-abc456", seedTask("T-seed-abc456", "succeeded"));
    const f = makeService({ store, now: () => 100 });
    await f.service.start();

    await f.service.handleInboundMessage(inbound({ text: "/qq status abc1" }));
    // 摘要首行展示可读标题，不再是裸短 id。
    expect(f.delivered.at(-1)?.text).toContain("任务 T-seed-abc123");
    expect(f.delivered.at(-1)?.text).not.toContain("QQ 任务 abc123");

    await f.service.handleInboundMessage(inbound({ text: "/qq status abc" }));
    expect(f.delivered.at(-1)?.text).toContain("命中 2 个任务");
    // 歧义提示里的短 id 是用户辨识并输入更长编号的依据，必须保留。
    expect(f.delivered.at(-1)?.text).toContain(shortTaskId("T-seed-abc123"));
    expect(f.delivered.at(-1)?.text).toContain(shortTaskId("T-seed-abc456"));

    await f.service.handleInboundMessage(inbound({ text: "/qq status zzz" }));
    expect(f.delivered.at(-1)?.text).toContain("未找到任务");
  });

  it("result / diff 输出已记录的结果与改动", async () => {
    const store = new MemoryStore();
    store.records.set(
      "T-seed-res001",
      seedTask("T-seed-res001", "succeeded", {
        result: {
          stopReason: "end_turn",
          summary: "修复完成",
          changes: [{ path: "src/a.ts", additions: 5, deletions: 1 }],
          artifacts: [],
        },
      }),
    );
    const f = makeService({ store, now: () => 100 });
    await f.service.start();

    await f.service.handleInboundMessage(inbound({ text: "/qq result res001" }));
    expect(f.delivered.at(-1)?.text).toContain("修复完成");

    await f.service.handleInboundMessage(inbound({ text: "/qq diff res001" }));
    expect(f.delivered.at(-1)?.text).toContain("src/a.ts");

    await f.service.handleInboundMessage(inbound({ text: "/qq result nope" }));
    expect(f.delivered.at(-1)?.text).toContain("未找到任务");
  });

  it("unbind 需特权身份 + 二次确认；/qq bind 已不是命令（回未知子命令）", async () => {
    const f = makeService({ binderOpenid: "u1" }); // SecretStorage 可读：显式绑定者
    await f.service.handleInboundMessage(inbound({ text: "/qq bind abcd12" }));
    expect(f.delivered.at(-1)?.text).toContain("未知子命令");
    expect(f.pendingUsers).toHaveLength(0);

    // 第一步：显式注入的绑定者（凭据可读）可发起，但只拿到确认码，不真正解绑。
    await f.service.handleInboundMessage(inbound({ text: "/qq unbind" }));
    expect(f.unbindCount.value).toBe(0);
    const prompt = f.delivered.at(-1)?.text ?? "";
    expect(prompt).toContain("确认请回复验证码");
    const code = /验证码 (\d{6})/u.exec(prompt)?.[1];
    expect(code).toMatch(/^\d{6}$/u);

    // 第二步：本人回复一次性确认码，才调用 host。
    await f.service.handleInboundMessage(inbound({ text: code!, msgId: "m-confirm" }));
    expect(f.unbindCount.value).toBe(1);
    expect(f.delivered.at(-1)?.text).toContain("已解绑");
  });

  it("answer 在没有等待问题时回明确提示", async () => {
    const store = new MemoryStore();
    store.records.set("T-seed-ans001", seedTask("T-seed-ans001", "succeeded"));
    const f = makeService({ store, now: () => 100 });
    await f.service.start();
    await f.service.handleInboundMessage(inbound({ text: "/qq answer ans001 继续" }));
    expect(f.delivered.at(-1)?.text).toContain("没有等待回答的问题");
  });

  it("stop 会请求宿主取消并落为 canceled", async () => {
    const f = makeService();
    f.host.dispatchTask = async (input) => {
      f.dispatches.push(input);
      // 模拟宿主在启动时把子会话 id 回填到共享任务对象上。
      input.task.correlation.superSessionId = "super-live";
      return new Promise<never>(() => undefined);
    };
    await f.service.handleInboundMessage(inbound({ msgId: "stop-1" }));
    await waitFor(() => f.dispatches.length === 1 && lastTask(f).status === "running");
    const taskId = lastTask(f).taskId;
    await f.service.handleTaskAction(taskId, "stop");
    expect(f.cancels).toEqual(["super-live"]);
    expect(lastTask(f).status).toBe("canceled");
    expect(f.delivered.at(-1)?.text).toContain("已请求停止任务");
  });

  it("merge / discard 转发给宿主并回显结果", async () => {
    const store = new MemoryStore();
    store.records.set(
      "T-seed-mrg001",
      seedTask("T-seed-mrg001", "needs_review", {
        correlation: { superSessionId: "super-mrg", branch: "iflow/qq/mrg" },
      }),
    );
    const f = makeService({ store, now: () => 100 });
    await f.service.start();

    await f.service.handleInboundMessage(inbound({ text: "/qq merge mrg001" }));
    expect(f.merges).toEqual(["super-mrg"]);
    expect(f.delivered.at(-1)?.text).toContain("已合并");

    await f.service.handleInboundMessage(inbound({ text: "/qq discard mrg001" }));
    expect(f.discards).toEqual(["super-mrg"]);
    expect(f.delivered.at(-1)?.text).toContain("工作分支已丢弃");
  });
});

describe("QqService — /qq refresh 三条分支节流去重", () => {
  /** 连点 5 次，断言该分支只发出 ≤1 条 QQ 消息 + 本地有一次性回执。 */
  async function assertFiveClicksSingleMessage(
    f: ReturnType<typeof makeService>,
    taskId: string,
    marker: string,
  ): Promise<void> {
    for (let i = 0; i < 5; i += 1) {
      await f.service.handleTaskAction(taskId, "refresh");
    }
    const sent = f.delivered.filter((item) => item.text.includes(marker));
    expect(sent.length).toBeLessThanOrEqual(1);
    expect(sent.length).toBeGreaterThan(0); // 第一次点击必须有回包
    // 节流命中给本地一次性回执，不是「点了没反应」。
    const receipts = f.notes.filter((note) => note.includes("已刷新"));
    expect(receipts.length).toBeGreaterThanOrEqual(1);
  }

  it("main 渠道分支：连点 5 次只发 1 条摘要", async () => {
    let clock = 30_000;
    const f = makeService({
      now: () => clock,
      monotonicNow: () => clock,
      newTaskChannel: "main",
    });
    let release!: () => void;
    const gate = new Promise<void>((resolve) => {
      release = resolve;
    });
    f.host.injectIntoMainSession = async () => {
      await gate; // 挂起注入：任务停在排队态
      throw new Error("unreachable");
    };
    await f.service.handleInboundMessage(inbound({ msgId: "e-rf-main" }));
    await waitFor(() => f.service.listTasks().length === 1);
    await assertFiveClicksSingleMessage(f, f.service.listTasks()[0]!.taskId, "QQ 任务");
    release();
  });

  it("未派发分支：连点 5 次只发 1 条提示", async () => {
    let clock = 40_000;
    const f = makeService({ now: () => clock, monotonicNow: () => clock });
    let release!: () => void;
    const gate = new Promise<void>((resolve) => {
      release = resolve;
    });
    // 派发挂起且尚未回填 superSessionId：refresh 走「尚未派发」分支。
    f.host.dispatchTask = async () => {
      await gate;
      throw new Error("unreachable");
    };
    await f.service.handleInboundMessage(inbound({ msgId: "e-rf-undis" }));
    await waitFor(() => f.service.listTasks().length === 1);
    await assertFiveClicksSingleMessage(f, f.service.listTasks()[0]!.taskId, "尚未派发");
    release();
  });

  it("读不到结果分支：连点 5 次只发 1 条提示", async () => {
    let clock = 50_000;
    const f = makeService({ now: () => clock, monotonicNow: () => clock });
    let release!: () => void;
    const gate = new Promise<void>((resolve) => {
      release = resolve;
    });
    f.host.dispatchTask = async (input) => {
      f.dispatches.push(input);
      input.task.correlation.superSessionId = "super-unread";
      await gate;
      throw new Error("unreachable");
    };
    f.host.readTaskOutcome = () => null;
    await f.service.handleInboundMessage(inbound({ msgId: "e-rf-unread" }));
    await waitFor(() => f.dispatches.length === 1 && lastTask(f).status === "running");
    await assertFiveClicksSingleMessage(f, lastTask(f).taskId, "暂时读取不到结果");
    release();
  });
});
