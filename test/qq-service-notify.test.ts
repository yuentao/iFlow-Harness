import { describe, expect, it, vi } from "vitest";
import { MemoryStore, makeService, inbound, seedTask, type ServiceFixture } from "./qq-service.fixtures.js";
import { QQ_PROGRESS_REFRESH_MIN_INTERVAL_MS } from "../src/qq/service.js";
import { shortTaskId, type QqTask } from "../shared/qq-task.js";


// ---------------------------------------------------------------------------
// 主会话纯文本正文轮同步：中间正文走独立进度分支，与最终结果严格隔离
// ---------------------------------------------------------------------------

describe("QqService — 主会话中间正文轮同步", () => {
  function seedInjected(f: ServiceFixture, taskId: string, overrides: Partial<QqTask> = {}): QqTask {
    const task = seedTask(taskId, "injected", { channel: "main", ...overrides });
    const internals = f.service as unknown as { tasks: Map<string, QqTask> };
    internals.tasks.set(taskId, task);
    return task;
  }

  it("只投 injected 的 main 任务，且整轮正文指纹去重（同一段不重复发）", async () => {
    let clock = 1_000;
    const f = makeService({ monotonicNow: () => clock });
    seedInjected(f, "mt-1");
    const text = "我先看一下项目结构，已经拆成两个子任务";

    await f.service.deliverMainTurnText("mt-1", text);
    expect(f.delivered).toHaveLength(1);
    expect(f.delivered[0]!.text).toBe(text);

    // 过了节流窗口再投同一段：指纹未变仍不重发。
    clock += QQ_PROGRESS_REFRESH_MIN_INTERVAL_MS + 1;
    await f.service.deliverMainTurnText("mt-1", text);
    expect(f.delivered).toHaveLength(1);
  });

  it("终态任务 / child 渠道任务 / 过短正文一律不投（不与最终结果重复）", async () => {
    const f = makeService();
    seedInjected(f, "mt-done", { status: "succeeded" });
    seedInjected(f, "mt-child", { channel: "child" as QqTask["channel"] });
    seedInjected(f, "mt-ok");

    await f.service.deliverMainTurnText("mt-done", "已经完成的任务正文");
    await f.service.deliverMainTurnText("mt-child", "超流体的正文");
    await f.service.deliverMainTurnText("mt-ok", "  ");
    await f.service.deliverMainTurnText("mt-ok", "嗯");
    expect(f.delivered).toHaveLength(0);
  });

  it("超长正文复用 chunkQqText 分片，不自己造轮子", async () => {
    const f = makeService();
    seedInjected(f, "mt-long");
    const text = `${"甲".repeat(3_500)}尾部标记`;
    await f.service.deliverMainTurnText("mt-long", text);
    expect(f.delivered.length).toBeGreaterThan(1);
    expect(f.delivered.map((d) => d.text).join("")).toBe(text);
  });
});

// ---------------------------------------------------------------------------
// 展示位标题化回归：标题化只作用于展示位，命令参数 / 空标题 / 歧义键不动
// ---------------------------------------------------------------------------

describe("QqService — 通知展示位标题化", () => {
  it("空标题时展示位退化为短 id，不出现空引号", async () => {
    const store = new MemoryStore();
    store.records.set(
      "T-seed-untitled",
      seedTask("T-seed-untitled", "succeeded", {
        payload: { prompt: "  \n ##  \n ", attachments: [], contexts: [] },
        result: {
          stopReason: "end_turn",
          summary: "完成",
          changes: [{ path: "src/a.ts", additions: 1, deletions: 0 }],
          artifacts: [],
        },
      }),
    );
    const f = makeService({ store, now: () => 100 });
    await f.service.start();

    await f.service.handleInboundMessage(inbound({ text: "/qq diff titled" }));
    const text = f.delivered.at(-1)?.text ?? "";
    expect(text.split("\n")[0]).toBe(`任务 ${shortTaskId("T-seed-untitled")} 改动（1 个文件）`);
    expect(text).not.toContain("任务「」");
    expect(text).not.toContain("任务 改动");
  });
});

// ---------------------------------------------------------------------------
// 远程接管提示：本地发起的任务没有 QQ 任务归属，完成提示走绑定者私聊
// ---------------------------------------------------------------------------

describe("QqService — 远程接管提示投递（notifyBoundUser）", () => {
  it("作为主动私聊消息投递给绑定者，不建任务、不改任务列表", async () => {
    const f = makeService();
    await f.service.start();

    const ok = await f.service.notifyBoundUser("  iFlow 已完成本轮回复  ");

    expect(ok).toBe(true);
    // 主动消息：不带 replyToMsgId（没有被动回复窗口可用），文本已 trim。
    expect(f.delivered).toEqual([
      { chatType: "private", chatId: "u1", text: "iFlow 已完成本轮回复" },
    ]);
    expect(f.service.listTasks()).toHaveLength(0);
  });

  it("空文本 / 未启动 / 无绑定者时不投递，也不抛错", async () => {
    const notStarted = makeService();
    expect(await notStarted.service.notifyBoundUser("提示")).toBe(false);
    expect(notStarted.delivered).toHaveLength(0);

    const started = makeService();
    await started.service.start();
    expect(await started.service.notifyBoundUser("   ")).toBe(false);
    expect(started.delivered).toHaveLength(0);

    // 白名单为空 → 推导不出绑定者私聊：静默放弃，绝不乱发。
    const unbound = makeService({ config: { allowedUsers: [] } });
    await unbound.service.start();
    expect(await unbound.service.notifyBoundUser("提示")).toBe(false);
    expect(unbound.delivered).toHaveLength(0);
  });

  it("平台拒绝时如实返回 false（不抛错、不伪造送达）", async () => {
    const f = makeService();
    await f.service.start();
    vi.spyOn(f.host, "deliver").mockResolvedValue({
      ok: false,
      error: "40054 主动消息额度已用尽",
      retryable: false,
    });

    await expect(f.service.notifyBoundUser("提示")).resolves.toBe(false);
  });
});
