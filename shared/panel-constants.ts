/**
 * Panel / Super Agent host 共享的超时与上限常量（零 VSCode 依赖）。
 *
 * 收敛自 panel.ts 与 super-agent-host.ts 的模块级常量：数值保持原样，只集中定义，
 * 消除两处「Mirrors the panel constant」复制注释带来的漂移风险。
 */

/** 审批卡与提问卡共用的用户应答窗口（5 分钟）。 */
export const APPROVAL_TIMEOUT_MS = 5 * 60_000;

/**
 * 内部纯文本任务（enhance / AI 标题）的硬超时。
 *
 * Unlike a user turn (no timeout by design, pitfall #13) these are
 * fire-and-forget conveniences — a wedged gateway must not hold their
 * internal session open forever; on timeout we cancel and give up silently.
 * Third-wave revision (gateway-probed 2026-10-09): 60s was too tight for
 * slow gateways — tencent/hy3 via Y-API spent 60-75s in reasoning before the
 * first content chunk (and CLI-internal rate-limit backoff pauses the update
 * stream with the wall clock still running), so the ceiling killed turns
 * whose enhanced text was in fact being produced. 180s + the idle abort
 * below covers slow-but-progressing turns while still reaping wedged ones.
 */
export const INTERNAL_PROMPT_TIMEOUT_MS = 180_000;

/** Abort an internal prompt whose session stream went silent for this long.
 * A healthy stream emits chunks every few seconds; the CLI's rate-limit
 * backoff pauses were observed well under this. Catches a mid-stream wedge
 * without waiting out the full wall-clock ceiling. */
export const INTERNAL_PROMPT_IDLE_MS = 90_000;

/** Turn-end memory extraction is a small JSON task; shorter ceilings keep it
 * from competing with the user's next turn on a slow gateway. */
export const MEMORY_EXTRACT_TIMEOUT_MS = 90_000;

/** Knowledge index generation summarizes a whole workspace; allow a longer
 * turn while still bounding a wedged gateway. */
export const KNOWLEDGE_PROMPT_TIMEOUT_MS = 180_000;

/** 知识库索引生成的 idle 上限。 */
export const KNOWLEDGE_PROMPT_IDLE_MS = 90_000;

/**
 * `/init` 索引等待超过这个时长后，webview 在进度状态行旁展示「暂时跳过」按钮。
 *
 * 这是一个固定阈值（不做用户设置），只控制按钮出现时机 —— 用户不点按钮时
 * /init 主会话回合仍会一直等到索引真正完成；点击后立刻放行主会话，索引
 * 自身不取消、继续在后台跑完并走既有补注入路径。
 */
export const INIT_INDEX_SKIP_BUTTON_DELAY_MS = 30_000;

/** 已归档子会话的节流写窗口。 */
export const SUPER_ARCHIVE_THROTTLE_MS = 800;

/** 子会话等待心跳 / 合并唤醒间隔。 */
export const SUPER_HEARTBEAT_MS = 1_500;

/**
 * 「新建会话」等待恢复 settle handle 的硬上限。
 *
 * 恢复进行中点新建会话会等 restore 的 settle 兑现来决定后续动作；若后台
 * I/O / CLI 挂起导致它永不兑现，新建会话就会永久悬挂（按钮一直转圈）。
 * 超时后记日志、如实提示用户并继续新建会话；恢复自身的 finally 仍会兑现
 * handle，因此超时不会泄漏未处理的 promise。
 */
export const RESTORE_SETTLE_TIMEOUT_MS = 120_000;
