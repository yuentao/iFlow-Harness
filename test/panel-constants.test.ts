/**
 * 统一常量与吞错助手的对账锁：
 *  - shared 超时/上限常量与 package.json 的声明值一致（陷阱 #14：空设置 / 漂移）；
 *  - swallow 收到错误时写日志（tag + 真实 message）且绝不抛出。
 */
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it, vi } from "vitest";
import {
  APPROVAL_TIMEOUT_MS,
  INTERNAL_PROMPT_IDLE_MS,
  INTERNAL_PROMPT_TIMEOUT_MS,
  KNOWLEDGE_PROMPT_IDLE_MS,
  KNOWLEDGE_PROMPT_TIMEOUT_MS,
  MEMORY_EXTRACT_TIMEOUT_MS,
  RESTORE_SETTLE_TIMEOUT_MS,
  SUPER_ARCHIVE_THROTTLE_MS,
  SUPER_HEARTBEAT_MS,
} from "../shared/panel-constants.js";
import { swallow } from "../shared/swallow.js";
import {
  DEFAULT_MAX_CONCURRENT_SUPER_SESSIONS,
  MAX_CONCURRENT_SUPER_SESSIONS,
  MIN_CONCURRENT_SUPER_SESSIONS,
} from "../shared/super-agent.js";

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, "..");
const pkg = JSON.parse(readFileSync(path.join(root, "package.json"), "utf8")) as {
  contributes: {
    configuration: {
      properties: Record<string, { default?: unknown; minimum?: number; maximum?: number }>;
    };
  };
};

interface FakeLog {
  info: (message: string) => void;
  warn: (message: string) => void;
  error: (message: string) => void;
}

describe("shared 常量与 package.json 声明对账", () => {
  it("审批卡 / 提问卡共用 5 分钟超时", () => {
    expect(APPROVAL_TIMEOUT_MS).toBe(5 * 60_000);
    expect(APPROVAL_TIMEOUT_MS).toBe(300_000);
  });

  it("maxConcurrent 默认值 / 下限 / 上限与 manifest 声明一致", () => {
    const schema = pkg.contributes.configuration.properties["iflow.superAgent.maxConcurrent"]!;
    expect(schema.default).toBe(5);
    expect(schema.minimum).toBe(1);
    expect(schema.maximum).toBe(20);
    expect(DEFAULT_MAX_CONCURRENT_SUPER_SESSIONS).toBe(schema.default);
    expect(MIN_CONCURRENT_SUPER_SESSIONS).toBe(schema.minimum);
    expect(MAX_CONCURRENT_SUPER_SESSIONS).toBe(schema.maximum);
  });

  it("集中后的超时 / 上限常量保持原值（不因收敛改变行为）", () => {
    expect(INTERNAL_PROMPT_TIMEOUT_MS).toBe(180_000);
    expect(KNOWLEDGE_PROMPT_TIMEOUT_MS).toBe(180_000);
    expect(MEMORY_EXTRACT_TIMEOUT_MS).toBe(90_000);
    expect(KNOWLEDGE_PROMPT_IDLE_MS).toBe(90_000);
    expect(INTERNAL_PROMPT_IDLE_MS).toBe(90_000);
    expect(SUPER_ARCHIVE_THROTTLE_MS).toBe(800);
    expect(SUPER_HEARTBEAT_MS).toBe(1_500);
  });

  it("恢复 settle 等待有硬上限，不会无限悬挂", () => {
    expect(RESTORE_SETTLE_TIMEOUT_MS).toBe(120_000);
    expect(RESTORE_SETTLE_TIMEOUT_MS).toBeGreaterThan(0);
    expect(Number.isFinite(RESTORE_SETTLE_TIMEOUT_MS)).toBe(true);
  });
});

describe("swallow 统一吞错助手", () => {
  it("收到错误时写日志（tag + 真实 message）且不抛", () => {
    const warn = vi.fn();
    const log: FakeLog = { info: vi.fn(), warn, error: vi.fn() };
    expect(() => swallow(log, "panel.dispose", new Error("disk full"))).not.toThrow();
    expect(warn).toHaveBeenCalledOnce();
    const message = warn.mock.calls[0]![0] as string;
    expect(message).toContain("panel.dispose");
    expect(message).toContain("disk full");
  });

  it("日志通道自身抛错时也不外抛", () => {
    const log: FakeLog = {
      info: vi.fn(),
      error: vi.fn(),
      warn: () => {
        throw new Error("logger down");
      },
    };
    expect(() => swallow(log, "super.listResidueItems", new Error("boom"))).not.toThrow();
  });
});
