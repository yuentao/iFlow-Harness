import { describe, expect, it } from "vitest";
import { makeService, inbound, waitFor } from "./qq-service.fixtures.js";
import type { QqConfig } from "../src/qq/config.js";
import { qqSpawnPolicyFor } from "../src/qq/service.js";


describe("QqService — 建任务 / 幂等 / 限流", () => {
  it("同一 msgId 重复投递只建一个任务，第二次回已受理", async () => {
    const f = makeService();
    f.host.dispatchTask = async (input) => {
      f.dispatches.push(input);
      return { superSessionId: "one" };
    };
    await f.service.handleInboundMessage(inbound({ msgId: "same", text: "/qq task 一" }));
    await f.service.handleInboundMessage(inbound({ msgId: "same", text: "/qq task 一" }));
    expect(f.service.listTasks()).toHaveLength(1);
    const acks = f.delivered.filter((item) => item.text.includes("已受理任务"));
    expect(acks).toHaveLength(2);
    expect(acks[1]?.text).toContain("不会重复执行");
    await waitFor(() => f.dispatches.length === 1);
  });

  it("派发后的看板投影透传 correlation.superSessionId（稳定关联进 QqTaskUi）", async () => {
    const f = makeService();
    // 模拟生产 panel-host.dispatchTask 的同步回填：派发当场写权威关联。
    f.host.dispatchTask = async (input) => {
      f.dispatches.push(input);
      input.task.correlation.superSessionId = "super-stable-1";
      return { superSessionId: "super-stable-1" };
    };
    await f.service.handleInboundMessage(inbound({ msgId: "proj-1", text: "/qq task 关联" }));
    await waitFor(() => f.dispatches.length === 1);
    const ui = f.service.listTasks()[0];
    expect(ui?.superSessionId).toBe("super-stable-1");
  });

  it("滑动窗口限流：超出时明确提示且不建任务", async () => {
    const f = makeService({ config: { rateLimitPerMin: 2 }, now: () => 1_000_000 });
    f.host.dispatchTask = async (input) => {
      f.dispatches.push(input);
      return { superSessionId: "rate" };
    };
    await f.service.handleInboundMessage(inbound({ msgId: "r1" }));
    await f.service.handleInboundMessage(inbound({ msgId: "r2" }));
    await f.service.handleInboundMessage(inbound({ msgId: "r3" }));
    expect(f.service.listTasks()).toHaveLength(2);
    expect(f.delivered.some((item) => item.text.includes("请求过于频繁"))).toBe(true);
  });

  it("提示词超长时拒绝并回可读原因", async () => {
    const f = makeService();
    await f.service.handleInboundMessage(
      inbound({ text: `/qq task ${"长".repeat(4001)}` }),
    );
    expect(f.service.listTasks()).toHaveLength(0);
    expect(f.delivered.some((item) => item.text.includes("超过上限"))).toBe(true);
  });
});

// ---------------------------------------------------------------------------
// 调度 / 并发 / 策略映射
// ---------------------------------------------------------------------------

describe("QqService — 调度与并发", () => {
  it("并发上限为 1 时第二个任务排队，完成后依次启动", async () => {
    const f = makeService({ config: { maxConcurrentTasks: 1 } });
    const releases: Array<(value: { superSessionId: string }) => void> = [];
    f.host.dispatchTask = (input) => {
      f.dispatches.push(input);
      return new Promise((resolve) => {
        releases.push(resolve);
      });
    };
    await f.service.handleInboundMessage(inbound({ msgId: "q1" }));
    await f.service.handleInboundMessage(inbound({ msgId: "q2" }));

    await waitFor(() => f.dispatches.length === 1);
    const statuses = f.service.listTasks().map((task) => task.status);
    expect(statuses.filter((status) => status === "running")).toHaveLength(1);
    expect(statuses.filter((status) => status === "queued")).toHaveLength(1);

    releases[0]!({ superSessionId: "s1" });
    await waitFor(() => f.dispatches.length === 2);
    releases[1]!({ superSessionId: "s2" });
    await waitFor(() =>
      f.service.listTasks().every((task) =>
        ["succeeded", "failed", "needs_review", "canceled", "timeout"].includes(task.status),
      ),
    );
  });

  it("策略映射：readonly / supervised / trusted 与未知值", () => {
    expect(qqSpawnPolicyFor("readonly")).toEqual({
      approval: "deny",
      disallowedTools: [
        "write_file",
        "replace",
        "multi_edit",
        "run_shell_command",
        "xml_escape",
      ],
    });
    expect(qqSpawnPolicyFor("supervised")).toEqual({
      approval: "supervised",
      disallowedTools: [],
    });
    expect(qqSpawnPolicyFor("trusted")).toEqual({ approval: "auto", disallowedTools: [] });
    expect(qqSpawnPolicyFor("dirty-value")).toEqual({
      approval: "supervised",
      disallowedTools: [],
    });
  });

  it("派发时把配置的 remotePolicy 映射成 approval 与工具黑名单", async () => {
    const trusted = makeService({ config: { remotePolicy: "trusted" } });
    await trusted.service.handleInboundMessage(inbound({ msgId: "p1" }));
    await waitFor(() => trusted.dispatches.length === 1);
    expect(trusted.dispatches[0]?.approval).toBe("auto");
    expect(trusted.dispatches[0]?.disallowedTools).toEqual([]);

    const readonly = makeService({
      config: { remotePolicy: "readonly" as unknown as QqConfig["remotePolicy"] },
    });
    await readonly.service.handleInboundMessage(inbound({ msgId: "p2" }));
    await waitFor(() => readonly.dispatches.length === 1);
    expect(readonly.dispatches[0]?.approval).toBe("deny");
    expect(readonly.dispatches[0]?.disallowedTools).toContain("write_file");
    expect(readonly.dispatches[0]?.disallowedTools).toContain("run_shell_command");

    const supervised = makeService({ config: { remotePolicy: "supervised" } });
    await supervised.service.handleInboundMessage(inbound({ msgId: "p3" }));
    await waitFor(() => supervised.dispatches.length === 1);
    expect(supervised.dispatches[0]?.approval).toBe("supervised");
    expect(supervised.dispatches[0]?.disallowedTools).toEqual([]);
  });
});
