/**
 * 子会话终态词表的**单一真源**（零 VSCode 依赖，纯逻辑）。
 *
 * 此前两处各执一份：`shared/super-agent.ts` 的严格 `SuperStatus` 三终态，与
 * `src/qq/wiring.ts` 的 8 别名词表（含 done / error / aborted / ...）。`qq-host`
 * 同时导入两个同名判定，新增状态时漏改一处，QQ 归档清理就会把整条任务挂到
 * 兜底超时都不收尾。现在规范集合、别名表、归一化与终态判定全部收敛在本文件；
 * 原两处只做 re-export，既有调用方逐字节不变。
 *
 * 行为契约（保持改前判定逐项一致）：
 *  - 规范终态 completed / failed / cancelled → true；
 *  - 历史别名 done→completed / error→failed / aborted→cancelled /
 *    interrupted→cancelled / merged→completed → true；
 *  - `canceled`（美式）刻意**不**进别名表：`isSuperCancelStatus` 认它，但旧词表
 *    不认，纳进来会把它的终态判定从 false 翻成 true（行为变更）；
 *  - 非终态 / 未知值 / 空串 / null / undefined → false。
 *
 * `SuperStatus` 类型也从这里导出：`super-agent.ts` re-export 保持既有 import
 * 路径不变，同时避免两者循环依赖（本模块零 import）。
 */

/** 子会话状态（原定义于 `shared/super-agent.ts`，下沉为零依赖真源）。 */
export type SuperStatus =
  /** 正在准备隔离环境（建 worktree / 起 CLI 进程）。 */
  | "preparing"
  /** 子会话执行中。 */
  | "running"
  /** 子会话在等用户应答（审批 / 提问 / Plan 退出）。 */
  | "awaiting_input"
  /** 已完成（终态）。 */
  | "completed"
  /** 失败（终态）。 */
  | "failed"
  /** 被中断（终态）。 */
  | "cancelled";

/** 规范终态集合。状态机与看板只认这三个值。 */
export const SUPER_TERMINAL_STATUSES: readonly SuperStatus[] = [
  "completed",
  "failed",
  "cancelled",
];

/**
 * 历史别名 → 规范终态值。键一律小写；大小写与空白由
 * {@link normalizeSuperStatus} 先归一。只收录旧词表里真实存在的别名 —— 新增
 * 别名必须同时更新本表与测试断言，绝不回退到「某个渠道自己再存一份」。
 */
export const SUPER_STATUS_ALIASES: Readonly<Record<string, SuperStatus>> = {
  done: "completed",
  error: "failed",
  aborted: "cancelled",
  interrupted: "cancelled",
  merged: "completed",
};

/**
 * QQ 归档清理兼容词表：规范终态 + 全部历史别名。
 *
 * 由上面两张表派生，顺序与改前的字面量数组一致（规范值在前、别名在后），
 * 因此 `src/qq/store.ts` 展开进 `DEFAULT_TERMINAL_STATUSES` 的结果不变。
 */
export const QQ_SUPER_TERMINAL_STATUSES: readonly string[] = [
  ...SUPER_TERMINAL_STATUSES,
  ...Object.keys(SUPER_STATUS_ALIASES),
];

/** 只做 trim + 小写（不映射别名）；QQ 的失败 / 取消 / 合并语义谓词沿用此口径。 */
export function superStatusKey(status: string | null | undefined): string {
  return typeof status === "string" ? status.trim().toLowerCase() : "";
}

/**
 * 别名归一化：trim + 小写 + 历史别名 → 规范终态值；未知值原样返回（小写）。
 *
 * 未知值原样返回而非归一成某个固定值：`isSuperCancelStatus` 依赖 `canceled`
 * 保持原形，`isTerminalSuperStatus` 也据此保持「canceled 非终态」的旧判定。
 */
export function normalizeSuperStatus(status: string | null | undefined): string {
  const key = superStatusKey(status);
  if (!key) return "";
  return SUPER_STATUS_ALIASES[key] ?? key;
}

/**
 * 跨渠道终态判定（唯一口径）。
 *
 * 入参刻意是 `string`：状态来自 wire / 归档，可能带着旧版本或脏值；用
 * `SuperStatus` 断言会让「未知值」被当成终态或非终态的其中一边。终态之后
 * 的所有事件都被忽略 —— 这是 `worker_done`「恰好发一次」语义的宿主侧
 * 等价物：迟到的进度帧 / 重复的完成帧不能把已完成的子会话改回运行中。
 */
export function isTerminalSuperStatus(status: string | null | undefined): boolean {
  return (SUPER_TERMINAL_STATUSES as readonly string[]).includes(normalizeSuperStatus(status));
}
