/**
 * slash 回合来源标记：宿主是唯一可信来源。
 *
 * panel.ts 在 slash 回合（`sendPrompt` 文本以 `/` 开头）里把
 * `currentTurnOriginSlashCommand` 置位，prepareSuperSpec 据此给本回合派发的
 * 任务打标记；模型载荷里同名字段一律丢弃，防止普通任务伪造来源绕过合并守卫。
 */
import { describe, it, expect } from "vitest";
import { SuperAgentHost } from "../src/panel/super-agent-host.js";
import type { SuperAgentHostCallbacks } from "../src/panel/super-agent-host.js";

function makeHost(): SuperAgentHost {
  const deps = {
    currentMainSessionId: () => "main",
    isDisposed: () => false,
    getServices: () => ({ workspaceRoot: null }),
    log: { info() {}, warn() {}, error() {} },
  } as unknown as SuperAgentHostCallbacks;
  return new SuperAgentHost(deps);
}

describe("super agent · slash 回合来源标记", () => {
  it("当前回合是 slash 命令时，派发的任务带 originSlashCommand", () => {
    const host = makeHost();
    host.currentTurnOriginSlashCommand = true;
    const spec = host.prepareSuperSpec({ title: "t", task: "x" }, () => {});
    expect(spec.originSlashCommand).toBe(true);
  });

  it("非 slash 回合不带标记，模型伪造的 originSlashCommand 被丢弃", () => {
    const host = makeHost();
    host.currentTurnOriginSlashCommand = false;
    const spec = host.prepareSuperSpec(
      { title: "t", task: "x", originSlashCommand: true },
      () => {},
    );
    expect(spec.originSlashCommand).toBeUndefined();
  });
});
