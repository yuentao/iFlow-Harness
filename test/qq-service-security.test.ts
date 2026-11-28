import { describe, expect, it } from "vitest";
import { makeService, inbound, waitFor, lastTask, APPROVAL_CODE_PATTERN } from "./qq-service.fixtures.js";
import type { InboundMessage } from "../src/qq/adapter/types.js";
import { QqService } from "../src/qq/service.js";
import type { QqTaskStore } from "../src/qq/store.js";
import type { SuperPermissionDecision } from "../src/panel/super-agent.js";
import { isTerminalStatus, shortTaskId } from "../shared/qq-task.js";


// ---------------------------------------------------------------------------
// 核心安全修复回归
// ---------------------------------------------------------------------------

describe("QqService — 安全修复：unbind 权限边界", () => {
  it("白名单内非绑定者/非管理员不能解绑，host 不被调用", async () => {
    const f = makeService({ config: { allowedUsers: ["u1", "u2"] }, binderOpenid: "u1" });
    await f.service.handleInboundMessage(
      inbound({ senderId: "u2", chatId: "u2", text: "/qq unbind" }),
    );
    expect(f.unbindCount.value).toBe(0);
    expect(f.delivered.at(-1)?.text).toContain("没有权限");
  });

  it("独立管理员白名单可发起二次确认，确认码错误不解绑", async () => {
    const f = makeService();
    // 用 options 注入管理员（makeService 未暴露该选项，直接构造注入见下例）。
    const service = new QqService({
      config: f.config,
      store: f.store as unknown as QqTaskStore,
      host: f.host,
      binderOpenid: "someone-else",
      adminOpenids: ["u1"],
    });
    await service.handleInboundMessage(inbound({ text: "/qq unbind" }));
    expect(f.unbindCount.value).toBe(0);
    const prompt = f.delivered.at(-1)?.text ?? "";
    const code = /验证码 (\d{6})/u.exec(prompt)?.[1] ?? "";

    await service.handleInboundMessage(
      inbound({ text: "000000" === code ? "111111" : "000000", msgId: "m-wrong" }),
    );
    expect(f.unbindCount.value).toBe(0);

    await service.handleInboundMessage(inbound({ text: code, msgId: "m-ok" }));
    expect(f.unbindCount.value).toBe(1);
  });

  it("确认码是一次性的：同一码第二次回复不会重复解绑", async () => {
    const f = makeService({ binderOpenid: "u1" });
    await f.service.handleInboundMessage(inbound({ text: "/qq unbind" }));
    const code = /验证码 (\d{6})/u.exec(f.delivered.at(-1)?.text ?? "")?.[1] ?? "";
    await f.service.handleInboundMessage(inbound({ text: code, msgId: "m-c1" }));
    await f.service.handleInboundMessage(inbound({ text: code, msgId: "m-c2" }));
    expect(f.unbindCount.value).toBe(1);
  });
});

describe("QqService — 安全修复：绑定者身份未知时拒绝特权操作", () => {
  it("① SecretStorage 不可达 + 白名单首项发起 unbind → 拒绝并说明凭据不可读，host 不被调用", async () => {
    // 不注入 binderOpenid：服务层读不到 SecretStorage，binderOpenid 退化为白名单首项 u1。
    const f = makeService({ config: { allowedUsers: ["u1", "u2"] } });
    await f.service.handleInboundMessage(inbound({ text: "/qq unbind" }));
    const reply = f.delivered.at(-1)?.text ?? "";
    expect(reply).toContain("没有权限解除绑定");
    expect(reply).toContain("无法确定扫码绑定者身份");
    expect(reply).toContain("拒绝解绑");
    expect(f.unbindCount.value).toBe(0);
    // 拒绝不得落下待确认槽位：随后回复任意验证码都不能解绑。
    await f.service.handleInboundMessage(inbound({ text: "123456", msgId: "m-after-deny" }));
    expect(f.unbindCount.value).toBe(0);
  });

  it("② SecretStorage 正常 + 绑定者发起 unbind → 二次确认后成功（保持原有行为）", async () => {
    const f = makeService({ binderOpenid: "u1" });
    await f.service.handleInboundMessage(inbound({ text: "/qq unbind" }));
    expect(f.unbindCount.value).toBe(0);
    const prompt = f.delivered.at(-1)?.text ?? "";
    expect(prompt).toContain("确认请回复验证码");
    const code = /验证码 (\d{6})/u.exec(prompt)?.[1] ?? "";
    expect(code).toMatch(/^\d{6}$/u);
    await f.service.handleInboundMessage(inbound({ text: code, msgId: "m-confirm" }));
    expect(f.unbindCount.value).toBe(1);
    expect(f.delivered.at(-1)?.text).toContain("已解绑");
  });

  it("③ 绑定者身份未知不影响普通聊天与派任务流程", async () => {
    const f = makeService({ config: { allowedUsers: ["u1", "u2"] } }); // 无 binderOpenid
    await f.service.handleInboundMessage(
      inbound({
        senderId: "u2",
        chatId: "u2",
        text: "/qq task 帮我修一下登录",
        msgId: "m-normal",
      }),
    );
    await waitFor(() => f.dispatches.length === 1);
    expect(f.dispatches[0]?.task.payload.prompt).toContain("帮我修一下登录");
    expect(f.delivered.some((item) => item.text.includes("没有权限解除绑定"))).toBe(false);
    // 白名单外用户仍走原有的待审核入队流程（语义不变）。
    await f.service.handleInboundMessage(
      inbound({ senderId: "outsider", chatId: "outsider", text: "hi", msgId: "m-outsider" }),
    );
    expect(f.pendingUsers).toHaveLength(1);
  });

  it("④ 绑定者身份未知时，白名单首项不能替他人审批任务（发起者本人不受影响）", async () => {
    // 无 binderOpenid → binderOpenid 退化为白名单首项 u1，但 u1 不是任务发起者。
    const f = makeService({ config: { allowedUsers: ["u1", "u2"] } });
    const decisions: SuperPermissionDecision[] = [];
    f.host.dispatchTask = async (input) => {
      f.dispatches.push(input);
      decisions.push(await input.onPermission({ sessionId: "s", toolName: "A", summary: "A" }));
      return { superSessionId: "super-approve-identity" };
    };
    await f.service.handleInboundMessage(
      inbound({ senderId: "u2", chatId: "u2", msgId: "m-approve-req" }),
    );
    await waitFor(() => lastTask(f).status === "waiting_approval");
    const task = lastTask(f);
    const code = APPROVAL_CODE_PATTERN.exec(
      f.delivered.find((item) => item.text.includes("/qq approve"))!.text,
    )?.[1]!;

    // 白名单首项 u1 借退化绑定者身份替 u2 审批 → 拒绝。
    await f.service.handleTaskAction(task.taskId, "approve", code, { actorOpenid: "u1" });
    expect(decisions).toHaveLength(0);
    expect(f.delivered.at(-1)?.text).toContain("只能由发起者或管理员处理");

    // 发起者本人 u2 仍可正常审批。
    await f.service.handleTaskAction(task.taskId, "approve", code, { actorOpenid: "u2" });
    await waitFor(() => decisions.length === 1);
    expect(decisions[0]).toBe("allow_once");
  });
});

describe("QqService — 安全修复：审批并发与身份", () => {
  it("并发两次权限请求不会留下悬挂 Promise：一次通过一次拒绝", async () => {
    const f = makeService();
    const decisions: SuperPermissionDecision[] = [];
    f.host.dispatchTask = async (input) => {
      f.dispatches.push(input);
      const [a, b] = await Promise.all([
        input.onPermission({ sessionId: "s", toolName: "A", summary: "A" }),
        input.onPermission({ sessionId: "s", toolName: "B", summary: "B" }),
      ]);
      decisions.push(a!, b!);
      return { superSessionId: "super-race" };
    };
    await f.service.handleInboundMessage(inbound({ msgId: "race-1" }));
    await waitFor(() => lastTask(f).status === "waiting_approval");
    const code = APPROVAL_CODE_PATTERN.exec(
      f.delivered.find((item) => item.text.includes("/qq approve"))!.text,
    )?.[1]!;
    await f.service.handleTaskAction(lastTask(f).taskId, "approve", code);
    await waitFor(() => decisions.length === 2);
    expect(decisions.filter((d) => d === "allow_once")).toHaveLength(1);
    expect(decisions.filter((d) => d === "deny")).toHaveLength(1);
  });

  it("群里非发起者即使拿到验证码也不能代批", async () => {
    const f = makeService({ config: { allowedUsers: ["u1", "u2"], allowedGroups: ["g1"] } });
    let decision: SuperPermissionDecision | undefined;
    f.host.dispatchTask = async (input) => {
      f.dispatches.push(input);
      decision = await input.onPermission({ sessionId: "s", toolName: "write_file", summary: "write_file" });
      return { superSessionId: "super-identity" };
    };
    await f.service.handleInboundMessage(inbound({ msgId: "identity-1" }));
    await waitFor(() => lastTask(f).status === "waiting_approval");
    const taskId = lastTask(f).taskId;
    const code = APPROVAL_CODE_PATTERN.exec(
      f.delivered.find((item) => item.text.includes("/qq approve"))!.text,
    )?.[1]!;

    await f.service.handleInboundMessage(
      inbound({
        chatType: "group",
        chatId: "g1",
        senderId: "u2",
        mentionsBot: true,
        text: `/qq approve ${shortTaskId(taskId)} ${code}`,
        msgId: "m-other",
      }),
    );
    expect(decision).toBeUndefined();
    expect(f.delivered.at(-1)?.text).toContain("只能由发起者或管理员");
    expect(lastTask(f).status).toBe("waiting_approval");

    await f.service.handleTaskAction(taskId, "approve", code);
    await waitFor(() => decision !== undefined);
    expect(decision).toBe("allow_once");
  });
});

describe("QqService — 安全修复：终态消费 outcome.status", () => {
  function runWithOutcome(status: string | undefined, stopReason: string | undefined) {
    const f = makeService();
    f.host.dispatchTask = async (input) => {
      f.dispatches.push(input);
      return { superSessionId: "super-status" };
    };
    f.host.readTaskOutcome = () => ({
      summary: "执行体汇报",
      ...(status ? { status } : {}),
      ...(stopReason ? { stopReason } : {}),
    });
    return f;
  }

  it("interrupted + 缺省 end_turn 如实记 canceled，不伪造成功", async () => {
    const f = runWithOutcome("interrupted", undefined);
    await f.service.handleInboundMessage(inbound({ msgId: "status-1" }));
    await waitFor(() => isTerminalStatus(lastTask(f).status));
    expect(lastTask(f).status).toBe("canceled");
  });

  it("error + end_turn 如实记 failed", async () => {
    const f = runWithOutcome("error", undefined);
    await f.service.handleInboundMessage(inbound({ msgId: "status-2" }));
    await waitFor(() => isTerminalStatus(lastTask(f).status));
    expect(lastTask(f).status).toBe("failed");
  });

  it("merged + 分支不再重复合并，直接记 succeeded", async () => {
    const f = runWithOutcome("merged", "end_turn");
    f.host.readTaskOutcome = () => ({
      summary: "已合并",
      status: "merged",
      branch: "iflow/qr/merged",
    });
    await f.service.handleInboundMessage(inbound({ msgId: "status-3" }));
    await waitFor(() => isTerminalStatus(lastTask(f).status));
    expect(lastTask(f).status).toBe("succeeded");
    expect(f.merges).toEqual([]);
  });
});

describe("QqService — 安全修复：幂等并发与畸形入站", () => {
  it("同一 msgId 并发到达只建一个任务、只派发一次", async () => {
    let release!: () => void;
    const gate = new Promise<void>((resolve) => {
      release = resolve;
    });
    const f = makeService();
    f.host.dispatchTask = async (input) => {
      f.dispatches.push(input);
      await gate;
      return { superSessionId: "super-idem" };
    };
    await Promise.all([
      f.service.handleInboundMessage(inbound({ msgId: "dupe-1" })),
      f.service.handleInboundMessage(inbound({ msgId: "dupe-1" })),
    ]);
    release();
    await waitFor(() => f.dispatches.length === 1);
    expect(f.store.records.size).toBe(1);
  });

  it("msgId 缺失时不建任务、不产生 qq-bot:undefined 幂等键", async () => {
    const f = makeService();
    await f.service.handleInboundMessage(inbound({ msgId: "", text: "做点事" }));
    expect(f.store.records.size).toBe(0);
    expect(f.dispatches).toHaveLength(0);
  });

  it("attachments 非数组不会抛错，按空附件处理", async () => {
    const f = makeService();
    await f.service.handleInboundMessage(
      inbound({ msgId: "bad-att", attachments: "not-an-array" as never }),
    );
    await waitFor(() => f.dispatches.length === 1);
    expect(lastTask(f).payload.attachments).toEqual([]);
  });

  it("完全畸形的入站对象不会打断服务", async () => {
    const f = makeService();
    await expect(
      f.service.handleInboundMessage(undefined as unknown as InboundMessage),
    ).resolves.toBeUndefined();
    expect(f.dispatches).toHaveLength(0);
  });
});
