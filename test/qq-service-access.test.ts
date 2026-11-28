import { describe, expect, it } from "vitest";
import { makeService, inbound, waitFor, LONG_OPENID } from "./qq-service.fixtures.js";

// ---------------------------------------------------------------------------
// 白名单 / 便捷路径 / 幂等 / 限流
// ---------------------------------------------------------------------------

describe("QqService — 入站准入", () => {
  it("发送者不在白名单时不回包，只记本地通知", async () => {
    const f = makeService();
    await f.service.handleInboundMessage(inbound({ senderId: "u2", chatId: "u2" }));
    expect(f.delivered).toHaveLength(0);
    expect(f.dispatches).toHaveLength(0);
    expect(f.notes.some((line) => line.includes("白名单"))).toBe(true);
  });

  it("群聊未列入 allowedGroups 或未 @ 机器人时静默拒绝", async () => {
    const f = makeService();
    await f.service.handleInboundMessage(
      inbound({ chatType: "group", chatId: "g2", mentionsBot: true }),
    );
    await f.service.handleInboundMessage(
      inbound({ chatType: "group", chatId: "g1", mentionsBot: false }),
    );
    expect(f.delivered).toHaveLength(0);
    expect(f.notes.filter((line) => line.includes("忽略")).length).toBeGreaterThanOrEqual(2);
  });

  it("私聊非命令文本在 enabled 时按任务派发", async () => {
    const f = makeService();
    f.host.dispatchTask = async (input) => {
      f.dispatches.push(input);
      return { superSessionId: "simple-1" };
    };
    await f.service.handleInboundMessage(inbound({ text: "帮我看看这个报错" }));
    expect(f.delivered[0]?.text).toContain("已受理任务");
    await waitFor(() => f.service.listTasks().length === 1);
    expect(f.service.listTasks()[0]?.promptPreview).toContain("帮我看看这个报错");
    await waitFor(() => f.dispatches.length === 1);
    expect(f.dispatches[0]?.task.payload.prompt).toBe("帮我看看这个报错");
    await waitFor(() => f.service.listTasks()[0]?.status === "succeeded");
  });

  it("enabled=false 时私聊非命令文本静默忽略", async () => {
    const f = makeService({ config: { enabled: false } });
    await f.service.handleInboundMessage(inbound({ text: "帮我看看这个报错" }));
    expect(f.delivered).toHaveLength(0);
    expect(f.service.listTasks()).toHaveLength(0);
  });
});

// ---------------------------------------------------------------------------
// 授权模型：白名单外的人只进待审核队列
// ---------------------------------------------------------------------------

describe("QqService — 待审核用户（授权模型）", () => {
  it("私聊未授权消息：不派发、不回执，交给 onPendingUser", async () => {
    const f = makeService({ now: () => 100 }); // allowedUsers: ["u1"]
    await f.service.handleInboundMessage(
      inbound({ chatId: "u2", senderId: "u2", text: "帮我看看这个报错" }),
    );
    expect(f.delivered).toHaveLength(0);
    expect(f.dispatches).toHaveLength(0);
    expect(f.service.listTasks()).toHaveLength(0);
    expect(f.pendingUsers).toHaveLength(1);
    expect(f.pendingUsers[0]).toEqual({
      openid: "u2",
      chatType: "private",
      preview: "帮我看看这个报错",
      at: 100,
    });
    expect(f.notes.some((line) => line.includes("白名单"))).toBe(true);
  });

  it("未授权用户发 /qq task 也只进待审核（不执行、不回执）", async () => {
    const f = makeService();
    await f.service.handleInboundMessage(
      inbound({ chatId: "u2", senderId: "u2", text: "/qq task 帮我改个东西" }),
    );
    expect(f.delivered).toHaveLength(0);
    expect(f.dispatches).toHaveLength(0);
    expect(f.service.listTasks()).toHaveLength(0);
    expect(f.pendingUsers).toHaveLength(1);
    expect(f.pendingUsers[0]?.preview).toContain("/qq task");
  });

  it("群聊未在 allowedGroups 时不记录（避免任意群刷记录）", async () => {
    const f = makeService();
    await f.service.handleInboundMessage(
      inbound({
        chatType: "group",
        chatId: "g2",
        senderId: "u2",
        mentionsBot: true,
        text: "拉机器人进群试试",
      }),
    );
    expect(f.pendingUsers).toHaveLength(0);
    expect(f.delivered).toHaveLength(0);
    expect(f.notes.some((line) => line.includes("忽略"))).toBe(true);
  });

  it("allowedGroups 内的群：未授权成员的消息入队并带 groupId", async () => {
    const f = makeService();
    await f.service.handleInboundMessage(
      inbound({
        chatType: "group",
        chatId: "g1",
        senderId: "u2",
        mentionsBot: true,
        text: "群里的请求",
      }),
    );
    expect(f.pendingUsers).toHaveLength(1);
    expect(f.pendingUsers[0]).toMatchObject({
      openid: "u2",
      chatType: "group",
      groupId: "g1",
      preview: "群里的请求",
    });
    expect(f.delivered).toHaveLength(0);
    expect(f.dispatches).toHaveLength(0);
  });

  it("白名单命中的消息正常执行，且不产生待审核记录", async () => {
    const f = makeService();
    await f.service.handleInboundMessage(inbound({ msgId: "ok-1" }));
    expect(f.pendingUsers).toHaveLength(0);
    expect(f.delivered[0]?.text).toContain("已受理任务");
    await waitFor(() => f.dispatches.length === 1);
  });
});

describe("QqService — 开放平台 id 脱敏", () => {
  it("通知 / 事件 / 看板投影都不含完整 openid 或群号", async () => {
    const f = makeService({ config: { allowedUsers: [LONG_OPENID] } });
    await f.service.handleInboundMessage(
      inbound({ msgId: "mask-1", senderId: LONG_OPENID, chatId: LONG_OPENID }),
    );
    await waitFor(() => f.service.listTasks().length === 1);

    const ui = f.service.listTasks()[0]!;
    expect(ui.senderId).toBe("D754********8D11");
    expect(ui.chatId).toBe("D754********8D11");

    const created = f.store.events.find((event) => event.type === "task_created");
    expect(created).toBeDefined();
    expect(JSON.stringify(created)).not.toContain(LONG_OPENID);

    expect(f.notes.join("\n")).not.toContain(LONG_OPENID);
  });

  it("限流通知与待审核通知里的 openid 也脱敏", async () => {
    const f = makeService({
      config: { allowedUsers: [LONG_OPENID], rateLimitPerMin: 1 },
    });
    await f.service.handleInboundMessage(
      inbound({ msgId: "mask-a", senderId: LONG_OPENID, chatId: LONG_OPENID }),
    );
    await f.service.handleInboundMessage(
      inbound({ msgId: "mask-b", senderId: LONG_OPENID, chatId: LONG_OPENID }),
    );
    expect(f.notes.join("\n")).toContain("触发限流");

    const other = "OTHEROPENID1234567890ABCDEF99";
    await f.service.handleInboundMessage(
      inbound({ msgId: "mask-c", senderId: other, chatId: other }),
    );
    expect(f.notes.join("\n")).toContain("待审核");

    const allNotes = f.notes.join("\n");
    expect(allNotes).not.toContain(LONG_OPENID);
    expect(allNotes).not.toContain(other);
    // 待审核队列本身仍保留完整 openid（授权依据，不是 UI/日志面）。
    expect(f.pendingUsers[0]?.openid).toBe(other);
  });
});

describe("QqService — 待审核入队结果诚实化", () => {
  it("入队成功时提示「已记入待审核」", async () => {
    const f = makeService();
    f.host.onPendingUser = (info) => {
      f.pendingUsers.push({ ...info });
      return { dropped: false };
    };
    await f.service.handleInboundMessage(
      inbound({ chatId: "u2", senderId: "u2", text: "帮我看看这个报错" }),
    );
    expect(f.pendingUsers).toHaveLength(1);
    expect(f.notes.some((n) => n.includes("已记入待审核"))).toBe(true);
    expect(f.notes.some((n) => n.includes("未能记入"))).toBe(false);
  });

  it("队列满被丢弃时不虚称「已记入」，如实提示未入队", async () => {
    const f = makeService();
    f.host.onPendingUser = (info) => {
      f.pendingUsers.push({ ...info });
      return { dropped: true };
    };
    await f.service.handleInboundMessage(
      inbound({ chatId: "u2", senderId: "u2", text: "帮我看看这个报错" }),
    );
    expect(f.pendingUsers).toHaveLength(1);
    expect(f.notes.some((n) => n.includes("已记入待审核"))).toBe(false);
    expect(f.notes.some((n) => n.includes("未能记入待审核"))).toBe(true);
  });
});
