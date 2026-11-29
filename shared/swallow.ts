/** 统一吞错助手所需的最小 output channel 表面。 */
export interface SwallowLogger {
  warn(message: string): void;
}

/** 从任意 thrown 值里取出真实错误描述。 */
function describeError(err: unknown): string {
  if (err instanceof Error) return err.message || err.name;
  if (typeof err === "string") return err;
  try {
    return JSON.stringify(err) ?? String(err);
  } catch {
    return String(err);
  }
}

/**
 * 统一吞错助手：把 best-effort 路径上的失败写进现有 output channel
 * （带 tag + 真实 message），绝不抛出。
 *
 * 日志本身也不允许抛——吞错路径上的二次异常会把原本可降级的失败变成真崩溃。
 * 写盘失败 / 残留查询失败等必须落日志，不能再静默呈现成「无数据 / 无残留」，
 * 便于后续从 Output 面板读到真实原因。
 */
export function swallow(log: SwallowLogger, tag: string, err: unknown): void {
  try {
    log.warn(`[${tag}] ${describeError(err)}`);
  } catch {
    // 日志通道损坏时保持沉默：吞错助手的存在意义就是绝不外抛。
  }
}
