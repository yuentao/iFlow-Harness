import { describe, expect, it, vi } from "vitest";
import { makeService, inbound, waitFor, lastTask, APPROVAL_CODE_PATTERN } from "./qq-service.fixtures.js";
import type { SuperPermissionDecision } from "../src/panel/super-agent.js";
import { shortTaskId } from "../shared/qq-task.js";


// ---------------------------------------------------------------------------
// 审批桥
// ---------------------------------------------------------------------------

describe("QqService — 审批桥", () => {
  it("正确验证码放行，任务最终收尾", async () => {
    const f = makeService();
    let decision: SuperPermissionDecision | undefined;
    f.host.dispatchTask = async (input) => {
      f.dispatches.push(input);
      decision = await input.onPermission({
        sessionId: "s-1",
        toolName: "run_shell_command",
        summary: "运行测试",
      });
      return { superSessionId: "super-approve" };
    };

    await f.service.handleInboundMessage(inbound({ msgId: "a1" }));
    await waitFor(() => lastTask(f).status === "waiting_approval");

    const approvalMessage = f.delivered.find((item) => item.text.includes("/qq approve"));
    expect(approvalMessage).toBeDefined();
    const code = APPROVAL_CODE_PATTERN.exec(approvalMessage!.text)?.[1];
    expect(code).toMatch(/^\d{4}$/u);

    const taskId = lastTask(f).taskId;
    await f.service.handleTaskAction(taskId, "approve", code);
    await waitFor(() => decision !== undefined);
    expect(decision).toBe("allow_once");
    await waitFor(() => lastTask(f).status === "succeeded");
    expect(f.notes.some((line) => line.includes("等待审批"))).toBe(true);
  });

  it("审批回执首行用任务标题，但 /qq approve|deny 命令参数保留短 id", async () => {
    const f = makeService();
    f.host.dispatchTask = async (input) => {
      f.dispatches.push(input);
      await input.onPermission({
        sessionId: "s-title",
        toolName: "run_shell_command",
        summary: "运行测试",
      });
      return { superSessionId: "super-title" };
    };

    await f.service.handleInboundMessage(inbound({ msgId: "a-title" }));
    await waitFor(() => lastTask(f).status === "waiting_approval");
    const taskId = lastTask(f).taskId;
    const message = f.delivered.find((item) => item.text.includes("/qq approve"))!;
    const firstLine = message.text.split("\n")[0]!;

    // 首行是展示位：用户消息「修一下这个问题」当标题，不再是裸短 id。
    expect(firstLine).toContain("任务 修一下这个问题 请求审批");
    expect(firstLine).not.toContain(`任务 ${shortTaskId(taskId)} 请求审批`);
    // 关键回归：命令参数位必须仍是短 id，否则回复的命令无法定位任务。
    expect(message.text).toContain(`/qq approve ${shortTaskId(taskId)} `);
    expect(message.text).toContain(`/qq deny ${shortTaskId(taskId)} 拒绝`);
  });

  it("错误验证码保留机会，连续三次错误按拒绝处理", async () => {
    const f = makeService();
    let decision: SuperPermissionDecision | undefined;
    f.host.dispatchTask = async (input) => {
      f.dispatches.push(input);
      decision = await input.onPermission({
        sessionId: "s-2",
        toolName: "write_file",
        summary: "写文件",
      });
      return { superSessionId: "super-wrong" };
    };

    await f.service.handleInboundMessage(inbound({ msgId: "a2" }));
    await waitFor(() => lastTask(f).status === "waiting_approval");
    const message = f.delivered.find((item) => item.text.includes("/qq approve"))!;
    const code = APPROVAL_CODE_PATTERN.exec(message.text)?.[1] ?? "1234";
    const wrong = code === "0000" ? "1111" : "0000";
    const taskId = lastTask(f).taskId;

    await f.service.handleTaskAction(taskId, "approve", wrong);
    expect(f.delivered.some((item) => item.text.includes("还可再试 2 次"))).toBe(true);
    expect(lastTask(f).status).toBe("waiting_approval");

    await f.service.handleTaskAction(taskId, "approve", wrong);
    expect(f.delivered.some((item) => item.text.includes("还可再试 1 次"))).toBe(true);

    await f.service.handleTaskAction(taskId, "approve", wrong);
    await waitFor(() => decision !== undefined);
    expect(decision).toBe("deny");
    expect(f.delivered.some((item) => item.text.includes("次数过多"))).toBe(true);
  });

  it("deny 直接拒绝", async () => {
    const f = makeService();
    let decision: SuperPermissionDecision | undefined;
    f.host.dispatchTask = async (input) => {
      f.dispatches.push(input);
      decision = await input.onPermission({
        sessionId: "s-3",
        toolName: "write_file",
        summary: "写文件",
      });
      return { superSessionId: "super-deny" };
    };

    await f.service.handleInboundMessage(inbound({ msgId: "a3" }));
    await waitFor(() => lastTask(f).status === "waiting_approval");
    const taskId = lastTask(f).taskId;
    await f.service.handleTaskAction(taskId, "deny");
    await waitFor(() => decision !== undefined);
    expect(decision).toBe("deny");
  });

  it("审批超时 4 分钟后按拒绝处理", async () => {
    vi.useFakeTimers();
    try {
      let nowValue = 5_000_000;
      const f = makeService({ now: () => nowValue });
      let decision: SuperPermissionDecision | undefined;
      f.host.dispatchTask = async (input) => {
        f.dispatches.push(input);
        decision = await input.onPermission({
          sessionId: "s-4",
          toolName: "edit_file",
          summary: "编辑",
        });
        return { superSessionId: "super-timeout" };
      };

      await f.service.handleInboundMessage(inbound({ msgId: "a4" }));
      for (let i = 0; i < 20 && lastTask(f).status !== "waiting_approval"; i += 1) {
        await vi.advanceTimersByTimeAsync(0);
      }
      expect(lastTask(f).status).toBe("waiting_approval");

      nowValue += 240_000;
      await vi.advanceTimersByTimeAsync(240_000);
      await vi.advanceTimersByTimeAsync(0);
      expect(decision).toBe("deny");
      expect(
        f.delivered.some((item) => item.text.includes("审批超时")),
      ).toBe(true);
    } finally {
      vi.useRealTimers();
    }
  });

  it("stop() 会把所有等待审批的请求按拒绝放行", async () => {
    const f = makeService();
    let decision: SuperPermissionDecision | undefined;
    f.host.dispatchTask = async (input) => {
      f.dispatches.push(input);
      decision = await input.onPermission({
        sessionId: "s-5",
        toolName: "run_shell_command",
        summary: "跑命令",
      });
      return { superSessionId: "super-stop" };
    };

    await f.service.handleInboundMessage(inbound({ msgId: "a5" }));
    await waitFor(() => lastTask(f).status === "waiting_approval");
    await f.service.stop();
    await waitFor(() => decision !== undefined);
    expect(decision).toBe("deny");
  });
});
