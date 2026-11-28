import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import {
  isTerminalSuperStatus,
  normalizeSuperStatus,
  QQ_SUPER_TERMINAL_STATUSES,
  SUPER_STATUS_ALIASES,
  SUPER_TERMINAL_STATUSES,
  superStatusKey,
} from "../shared/super-status.js";
import { isTerminalSuperStatus as fromSuperAgent } from "../shared/super-agent.js";
import {
  isSuperCancelStatus,
  isSuperFailureStatus,
  isSuperMergedStatus,
  isTerminalSuperStatus as fromWiring,
  QQ_SUPER_TERMINAL_STATUSES as wiringTable,
  qqSuperStatusKey,
} from "../src/qq/wiring.js";

const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

/** 改前两张词表的逐项判定（旧 super-agent.ts 三终态 + 旧 wiring.ts 八项别名）。 */
const TERMINAL_CASES: ReadonlyArray<readonly [string | null | undefined, boolean]> = [
  // 规范终态：旧 super-agent 与旧 wiring 一致判 true。
  ["completed", true],
  ["failed", true],
  ["cancelled", true],
  // 历史别名：旧 wiring 词表判 true（QQ 归档 / waitForSettle 口径）。
  ["done", true],
  ["error", true],
  ["aborted", true],
  ["interrupted", true],
  ["merged", true],
  // 大小写 / 空白：旧 qqSuperStatusKey 做 trim + 小写。
  [" COMPLETED ", true],
  ["  DOne  ", true],
  ["ERROR", true],
  // 非终态 / 未知值：两张旧词表都判 false。
  ["preparing", false],
  ["running", false],
  ["awaiting_input", false],
  // 美式 canceled 刻意不进别名表：旧词表不认，统一后也必须保持 false。
  ["canceled", false],
  ["CANCELED", false],
  ["", false],
  ["   ", false],
  ["???", false],
  ["random", false],
  [undefined, false],
  [null, false],
];

describe("super-status 单一真源", () => {
  it("规范终态集合、别名表、QQ 词表与改前逐字一致", () => {
    expect(SUPER_TERMINAL_STATUSES).toEqual(["completed", "failed", "cancelled"]);
    expect(SUPER_STATUS_ALIASES).toEqual({
      done: "completed",
      error: "failed",
      aborted: "cancelled",
      interrupted: "cancelled",
      merged: "completed",
    });
    expect(QQ_SUPER_TERMINAL_STATUSES).toEqual([
      "completed",
      "failed",
      "cancelled",
      "done",
      "error",
      "aborted",
      "interrupted",
      "merged",
    ]);
  });

  it("super-agent / wiring 的导出就是同一真源（同一函数/数组引用）", () => {
    expect(fromSuperAgent).toBe(isTerminalSuperStatus);
    expect(fromWiring).toBe(isTerminalSuperStatus);
    expect(wiringTable).toBe(QQ_SUPER_TERMINAL_STATUSES);
    expect(qqSuperStatusKey).toBe(superStatusKey);
  });
});

describe("normalizeSuperStatus 别名归一化", () => {
  const NORMALIZE_CASES: ReadonlyArray<readonly [string | null | undefined, string]> = [
    ["completed", "completed"],
    ["failed", "failed"],
    ["cancelled", "cancelled"],
    ["done", "completed"],
    ["error", "failed"],
    ["aborted", "cancelled"],
    ["interrupted", "cancelled"],
    ["merged", "completed"],
    ["  DONE  ", "completed"],
    ["Error", "failed"],
    // 未知值原样小写返回：canceled 依赖此保持「非终态」的旧判定。
    ["canceled", "canceled"],
    ["preparing", "preparing"],
    ["???", "???"],
    ["", ""],
    ["   ", ""],
    [undefined, ""],
    [null, ""],
  ];

  it.each(NORMALIZE_CASES)("%s → %s", (input, expected) => {
    expect(normalizeSuperStatus(input)).toBe(expected);
  });

  it("superStatusKey 只做 trim + 小写，不映射别名", () => {
    expect(superStatusKey("  DONE  ")).toBe("done");
    expect(superStatusKey(null)).toBe("");
  });
});

describe("isTerminalSuperStatus 终态判定保持改前逐项一致", () => {
  it.each(TERMINAL_CASES)("%s → %s", (status, expected) => {
    expect(isTerminalSuperStatus(status)).toBe(expected);
    // 三条 re-export / delegate 路径必须给出同一结果。
    expect(fromSuperAgent(status)).toBe(expected);
    expect(fromWiring(status)).toBe(expected);
  });
});

describe("QQ 语义谓词不变", () => {
  it("canceled / aborted / interrupted 仍被 isSuperCancelStatus 认作取消", () => {
    expect(isSuperCancelStatus("cancelled")).toBe(true);
    expect(isSuperCancelStatus("canceled")).toBe(true);
    expect(isSuperCancelStatus("aborted")).toBe(true);
    expect(isSuperCancelStatus("interrupted")).toBe(true);
    expect(isSuperCancelStatus("done")).toBe(false);
  });

  it("失败 / 已合并谓词逐项不变", () => {
    expect(isSuperFailureStatus("failed")).toBe(true);
    expect(isSuperFailureStatus("error")).toBe(true);
    expect(isSuperFailureStatus("cancelled")).toBe(false);
    expect(isSuperMergedStatus("merged")).toBe(true);
    expect(isSuperMergedStatus(" MERGED ")).toBe(true);
    expect(isSuperMergedStatus("done")).toBe(false);
  });
});

describe("单点化静态约束", () => {
  it("src/qq/wiring.ts 不再自带本地终态数组定义", () => {
    const wiring = readFileSync(path.join(REPO_ROOT, "src/qq/wiring.ts"), "utf8");
    // 旧定义形如 `export const QQ_SUPER_TERMINAL_STATUSES: readonly string[] = [`。
    expect(wiring).not.toMatch(
      /(?:export\s+)?const\s+QQ_SUPER_TERMINAL_STATUSES\s*:\s*readonly\s+string\[\]\s*=\s*\[/,
    );
    // 也不得再各自实现终态判定 / 归一化逻辑。
    expect(wiring).not.toMatch(/export\s+function\s+isTerminalSuperStatus\s*\(/);
    expect(wiring).not.toMatch(/export\s+function\s+qqSuperStatusKey\s*\(/);
    // 保留符号必须来自 shared/super-status.ts 的 re-export。
    expect(wiring).toMatch(/from\s+["']\.\.\/\.\.\/shared\/super-status\.js["']/);
  });
});
