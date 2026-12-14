/**
 * QQ 任务编排器（Wave3-B1）：命令路由、队列调度、审批桥与结果回传。
 *
 * 职责边界：
 *  - **只做编排**。真正的执行体（Super Agent 子会话 / CLI 进程）、分支合并、
 *    账号绑定都由宿主通过 {@link QqServiceHost} 提供；适配器只把
 *    {@link InboundMessage} 交进来，把回复经 host 发出去。
 *  - 不 import vscode：配置由调用方注入 {@link QqConfig}，测试不需要编辑器。
 *  - 状态机与摘要/分片全部复用 `shared/qq-task.ts`，命令解析复用
 *    `shared/qq-command.ts` —— 本模块不重复造词表，也不就地改任务对象
 *    （每一步都经 `transitionQqTask` 生成新对象再落盘）。
 *
 * 安全默认：
 *  - 白名单不通过时**不回包、不执行任务**（防止探测通道是否存在），只写本地
 *    日志，并把这个人交给宿主的待审核队列（`onPendingUser`）—— 只有私聊，
 *    或「允许列表内的群」里的消息才会入队，避免任意群刷记录。
 *  - 白名单只有两个来源：扫码者本人（宿主在扫码成功时自动写入）与面板人工
 *    放行；没有任何聊天命令能把自己加进白名单。
 *  - 审批超时 / 停止 / 任何异常都按 `deny` 处理，绝不伪造批准。
 *  - 远程策略 `readonly` 会把写入类工具直接放进 `disallowedTools`，而不是
 *    依赖 agent 自觉。
 *
 * 持久化纪律：每次状态变化都 `store.saveTask` + `store.appendEvent`，宿主重启
 * 后 `start()` 会把所有非终态任务**如实**标记为失败（reason=host_restarted），
 * 绝不谎称它们还在跑。
 */

import { randomInt } from "node:crypto";
import type { InboundAttachment, InboundMessage } from "./adapter/types.js";
import type { QqConfig } from "./config.js";
import type { QqPendingUserInput } from "./pending-users.js";
import type { QqTaskEvent, QqTaskRecord, QqTaskStore } from "./store.js";
import {
  buildQqTaskResult,
  chunkQqText,
  createQqTask,
  DEFAULT_QQ_TASK_LIMITS,
  formatQqTaskSummary,
  isTerminalStatus,
  makeIdempotencyKey,
  qqTaskStatusLabel,
  qqTaskTitle,
  shortTaskId,
  transitionQqTask,
  validateQqTaskRequest,
  type QqRemotePolicy,
  type QqResultDetail,
  type QqTask,
  type QqTaskChannel,
  type QqTaskError,
  type QqTaskResult,
  type QqTaskStatus,
  type QqTaskUsage,
} from "../../shared/qq-task.js";
import { QQ_APPROVAL_TIMEOUT_MINUTES, maskQqOpenId } from "../../shared/qq-access.js";
import {
  buildQqHelpText,
  normalizeCommandText,
  parseQqCommand,
  type QqCommandIntent,
} from "../../shared/qq-command.js";
import type { Block, QqTaskUi, TurnChangeUi } from "../../shared/messages.js";
import {
  isSuperCancelStatus,
  isSuperFailureStatus,
  isSuperMergedStatus,
} from "./wiring.js";
import { identityTranslate, type QqTranslate } from "./translate.js";

/**
 * 固定适配器前缀。阶段4 收敛为仅 QQBot 后，`iflow.qq.adapter` 设置项已移除，
 * 幂等键与任务来源统一用此常量，不再从配置读取。
 */
const QQ_ADAPTER = "qqbot";
import type {
  SuperApprovalMode,
  SuperPermissionDecision,
  SuperPermissionRequest,
} from "../panel/super-agent.js";

// ---------------------------------------------------------------------------
// 宿主契约（由 panel 实现，本模块只消费）
// ---------------------------------------------------------------------------

/** 派发任务时交给宿主的策略与审批回调。 */
export interface QqServiceDispatchInput {
  task: QqTask;
  approval: SuperApprovalMode;
  disallowedTools: string[];
  onPermission: (request: SuperPermissionRequest) => Promise<SuperPermissionDecision>;
}

/** 宿主派发结果：子会话 id，以及（worktree 隔离时的）分支名与工作目录。 */
export interface QqServiceDispatchResult {
  superSessionId: string;
  branch?: string;
  /**
   * worktree 的绝对路径（隔离执行时）。落进任务记录，供 manager 记录缺失时
   * 凭磁盘事实做合并 / 丢弃兜底。
   */
  worktreePath?: string;
}

/** 宿主对任务执行情况的只读快照（不知道的字段就别填）。 */
export interface QqServiceTaskOutcome {
  summary: string;
  stopReason?: string;
  /** 执行体自身的状态快照（如 running / merged / interrupted），原样透传。 */
  status?: string;
  changes?: Array<{ path: string; additions: number; deletions: number }>;
  usage?: unknown;
  branch?: string;
}

/** 一次投递的完整结果：`ok` 之外还带适配器的可重试判定（4xx 拒绝不重试）。 */
export interface QqDeliveryOutcome {
  ok: boolean;
  /** 适配器明确判定失败不值得重试（确定性拒绝）时才有值；缺省视为可重试。 */
  retryable?: boolean;
  /**
   * 平台拒绝的**原始文案**（含平台错误码，例如
   * 「QQBot: 业务错误 40054（主动消息额度已用尽）」）。
   *
   * 为什么不能丢：这一层原先在 `src/panel/qqbot-host.ts` 被直接扔掉，导致
   * ① 面板与 `health().detail` 看不到真实拒绝原因；② 任务记录里只有一句
   * 「未能送达」，没有错误码；③ 用户无从判断是额度用尽、回复窗口过期还是
   * 频率限制。透传后上层才谈得上「如实留痕」。
   */
  error?: string;
}

/** 发往 QQ 的文本消息。 */
export interface QqServiceDeliverInput {
  chatType: "private" | "group";
  chatId: string;
  text: string;
  replyToMsgId?: string;
  /**
   * 逻辑消息去重键：同一逻辑消息（含其全部重试）共用一个键，adapter 据此
   * 复用同一个 `msg_seq`，让 QQ 平台按 `(msg_id, msg_seq)` 去重 —— 网络
   * 超时但其实已送达的重试不会刷出重复消息。
   */
  dedupeKey?: string;
}

/** 转发给 QQ 的一个问题（结构形状与 `_iflow/user/questions` 的 UserQuestion 同构）。 */
export interface QqRemoteQuestion {
  /** 问题短标签，同时是答案映射的键。 */
  header: string;
  /** 完整问题正文。 */
  question: string;
  /** 可选项（有值就在提醒里列出，QQ 用户仍以自由文本作答）。 */
  options?: readonly { label: string; description?: string }[];
  /** 是否多选（决定回灌给 agent 的答案是数组还是单值）。 */
  multiSelect?: boolean;
}

/** 一次远程任务提问提醒的输入。 */
export interface QqRemoteQuestionInput {
  /** 产生提问的 Super Agent 子会话 id（对应 `QqTask.correlation.superSessionId`）。 */
  superSessionId: string;
  /** agent 的问题，逐字搬运，不改写。 */
  questions: readonly QqRemoteQuestion[];
  /** 子会话标题（仅用于本地日志，不发给 QQ）。 */
  title?: string;
}

/**
 * 把 agent 的提问渲染成 QQ 纯文本提醒。
 *
 * 不使用 Markdown（QQ 客户端不渲染）；多个问题时给用户一个明确说明：这段自由
 * 文本会作为所有问题的答案提交 —— 这是自由文本通道的诚实取舍（见报告）。
 */
export function formatQqQuestionNotice(
  shortId: string,
  questions: readonly QqRemoteQuestion[],
  timeoutMs: number,
  title?: string,
): string {
  // 首行是展示位：有可读标题时用标题，否则退回短 id（向后兼容）。
  // 末尾的 /qq answer 命令参数位必须继续用 shortId，否则命令失效。
  const label = title && title.trim() ? `「${title}」` : ` ${shortId} `;
  const lines = [`任务${label}需要你回答：`, ""];
  questions.forEach((question, index) => {
    lines.push(`${index + 1}. ${question.question || question.header}`);
    if (question.options && question.options.length > 0) {
      lines.push(`   选项：${question.options.map((option) => option.label).join(" / ")}`);
    }
  });
  lines.push("");
  lines.push(`回复 /qq answer ${shortId} <回答> 作答。`);
  if (questions.length > 1) lines.push("这段回答会作为上面所有问题的答案提交。");
  lines.push(`逾期（${Math.max(1, Math.round(timeoutMs / 60_000))} 分钟）按未回答继续。`);
  return lines.join("\n");
}

/**
 * 主会话注入：一次把消息投进主会话并等那一轮结束的完整输入。
 *
 * 排队/等待空闲由宿主实现（同一 ACP 会话上并发两个回合会把转录与上下文
 * 搅乱），服务只关心「是否真的投出去了」与「那一轮的 assistant 文本」。
 */
export interface QqMainInjectInput {
  /** 完整任务记录（宿主可读 source / payload，不得改写它）。 */
  task: QqTask;
  /** 模型可见正文（已含来源包裹）。 */
  text: string;
  /** 转录气泡正文（不含来源包裹；来源由 `origin` 标记）。 */
  displayText: string;
  /** 转录块来源标记，webview 据此渲染 QQ 徽标。 */
  origin: "qq";
  /**
   * 消息**真的投进主会话**时回调（这一轮已经开始）。服务据此把任务从
   * queued 切到 injected —— 排队等空闲不算注入。
   */
  onInjected: () => void | Promise<void>;
  /** 取消信号（`/qq stop`、服务停止）。宿主必须尽快放弃等待。 */
  signal: AbortSignal;
  /** 等待主会话空闲的上限（毫秒）；超时如实失败，不静默丢失。 */
  timeoutMs: number;
}

/** 一次主会话注入的结果（缺项保持 undefined，绝不编造）。 */
export interface QqMainInjectResult {
  /** 消息是否真的投进主会话并跑完了那一轮。 */
  injected: boolean;
  /** 那一轮 assistant 的正文（不含思考过程）；没有正文就是空串。 */
  text?: string;
  /** 那一轮的停止原因（end_turn / cancelled / error…）。 */
  stopReason?: string;
  /** 该轮以错误收尾（宿主状态为 error）。 */
  failed?: boolean;
  /** 未注入 / 失败的可读原因（如实报告给 QQ）。 */
  reason?: string;
  /** 被取消（`/qq stop` 或通道停止）：调用方不当作失败投递。 */
  canceled?: boolean;
  /**
   * 宿主观察到这一轮把任务派给了子会话。
   *
   * 主会话被设定为「只委派、不执行」：这一轮的 assistant 文本通常只是
   * 「已派子会话去做」的占位答复，真正的最终答复会在子会话完成后由宿主以
   * hidden/reportTurn 另起一轮产生。为 true 时服务**不**把本轮文本当最终回执，
   * 任务停在 `injected` 等宿主随后调用 `completeMainFinalAnswer` 回传真正答复。
   * 缺省 / false 保持旧语义（本轮文本即最终答复），兼容直接在主会话作答的情形。
   */
  delegated?: boolean;
}

/**
 * 一次丢弃的结果。
 *
 * 丢弃不是「调用成功就什么都没了」：git 在分支还带着未合并提交时会保下
 * 分支（只删工作目录），子会话记录也可能早已不在（ok=false）。把这层事实
 * 回给服务，看板与 QQ 回执才能如实说明「哪些东西真的没了」。
 */
export interface QqDiscardResult {
  /**
   * **必须显式为 `true`** 才算真的丢弃成功。
   *
   * 缺省（`undefined`）表示宿主没有给出结论 —— 上层按**失败**处理，绝不把
   * `undefined` / `{}` 读成成功（那会让「文件夹根本没删」被回执成「已丢弃」）。
   */
  ok?: boolean;
  /** true = 工作目录已删、分支因未合并提交被保留。 */
  branchKept?: boolean;
  /** 分支被保留的原因（git 原话，不加工）。 */
  reason?: string;
}

/**
 * 宿主能力面。
 *
 * 实现在 `panel.ts`；本任务只定义契约，便于 B2 接线与单测注入假实现。
 */
export interface QqServiceHost {
  /** 当前窗口的工作区根列表（配置未指定 workspace 时取第一个）。 */
  workspaceRoots(): string[];
  /** 把一个 QQ 任务交给执行体（Super Agent 子会话）。 */
  dispatchTask(input: QqServiceDispatchInput): Promise<QqServiceDispatchResult>;
  /** 请求停止一个正在跑的子会话。 */
  cancelTask(superSessionId: string): Promise<void>;
  /** 把任务分支合并回当前分支。 */
  mergeTask(superSessionId: string): Promise<{ ok: boolean; detail: string }>;
  /** 丢弃任务分支 / 工作目录（结果交给上层如实回报）。 */
  discardTask(superSessionId: string): Promise<QqDiscardResult>;
  /** 读取任务的最终观测数据；读不到时返回 null。 */
  readTaskOutcome(superSessionId: string): QqServiceTaskOutcome | null;
  /**
   * 主会话渠道：把消息排队注入主会话，等这一轮结束后返回该轮 assistant 文本。
   *
   * 可选：QQ 消息固定走主会话，宿主需要实现它；缺失时任务如实失败
   *（`main_route_unavailable`），绝不退化成子会话。
   */
  injectIntoMainSession?(input: QqMainInjectInput): Promise<QqMainInjectResult>;
  /**
   * 停止某个主会话渠道路径上的任务：取消「等待空闲」与正在跑的那一轮。
   *
   * 返回是否真的命中（false = 该任务不在注入流程里，调用方按队列项处理）。
   */
  cancelMainInjection?(taskId: string): Promise<boolean> | boolean;
  /**
   * 回复一条 QQ 消息。返回完整投递结果：除 `ok` 外还透传适配器的
   * `retryable` 判定 —— 4xx 类确定性拒绝不该被上层重试循环再烧一遍。
   */
  deliver(msg: QqServiceDeliverInput): Promise<QqDeliveryOutcome>;
  /**
   * 白名单外的人发来消息：交给宿主的待审核队列。
   *
   * 语义是「**只记录**」——服务不会执行任务、也不会回执；宿主负责去重累积、
   * 落盘并在面板里展示，由用户决定放行（写进 `allowedUsers`）或拒绝。
   * 只有私聊，或「`allowedGroups` 内的群」的消息才会走到这里。
   *
   * 返回入队是否被丢弃（队列满 / 写入失败）：`dropped === true` 时服务
   * **不得**声称「已记入」，必须如实告知未入队。同步实现直接返回对象，
   * 异步实现返回 promise 即可；不关心的实现可以返回 undefined（视为已记入）。
   *
   * 实现**不得抛错**（这里是消息处理路径，抛错会打断整条入站流程）。
   */
  onPendingUser(
    info: QqPendingUserInput,
  ): { dropped: boolean } | Promise<{ dropped: boolean }> | void;
  /** 解除当前账号绑定。 */
  unbindAccount(): Promise<{ ok: boolean; message: string }>;
  /**
   * 把远程任务的提问答案送回 agent（宿主侧 `SuperAgentManager.respond`）。
   *
   * 参数与 `_iflow/user/questions` 的回包同构：`answers` 以问题 `header` 为键。
   * 返回是否真的命中了一个挂起的提问（子会话可能已超时 / 已被回答）。
   *
   * 可选：没有这条端口时，提问提醒仍会转发给 QQ，但用户回答无法送回 agent
   * ——此时服务如实回执「回答未能送达」，绝不假装提交成功。
   */
  answerRemoteQuestion?(
    superSessionId: string,
    answers: Record<string, string | string[]>,
  ): boolean;
  /**
   * 把 **主会话渠道**任务的提问答案送回主会话挂起的 `_iflow/user/questions`。
   *
   * 与 {@link answerRemoteQuestion} 的区别只在寻址方式：子会话按
   * `superSessionId` 找 `SuperAgentManager.respond`，主会话按 `taskId` 找面板
   * `pendingQuestions` 槽位里属于这一轮的那张卡。返回值同样是「是否真的命中
   * 一个挂起提问」；端口缺失或抛错时服务如实回执「回答未能送达」，绝不假装
   * 提交成功。超时 / 停止按未回答回灌空答案也走这条端口。
   */
  answerMainQuestion?(
    taskId: string,
    answers: Record<string, string | string[]>,
  ): boolean;
  /** 本地通知（面板 toast / 日志），不发给 QQ。 */
  notify(text: string): void;
}

/** 构造参数。`now` / `log` / `onChanged` 可注入，便于单测确定化。 */
export interface QqServiceOptions {
  config: QqConfig;
  store: QqTaskStore;
  host: QqServiceHost;
  now?: () => number;
  log?: (line: string) => void;
  /**
   * 任务记录发生变化后的通知（宿主据此刷新 `SessionState.qqTasks` 投影）。
   *
   * 没有这条通道时看板只在「收到消息 / 改设置 / 重开面板」时刷新，于是任务
   * 被派发后卡片永远停在「已校验 · 耗时 0 秒 · 停止」——终态、真实耗时与
   * 动作按钮都不会跟随服务里的真实状态。实现在 `panel.ts`，只做投影重算。
   */
  onChanged?: () => void;
  /** 结果回包重试的基础间隔（毫秒，缺省 {@link QQ_DELIVERY_RETRY_DELAY_MS}）。 */
  deliveryRetryDelayMs?: number;
  /**
   * 远程任务提问提醒的应答窗口（毫秒，缺省 {@link QQ_ANSWER_TIMEOUT_MS}）。
   *
   * 必须短于子会话自身的提问超时（`SUPER_PENDING_TIMEOUT_MS`），才能抢在内核
   * 按「未回答」继续之前把 QQ 用户的答案送进去。测试可注入小值确定化。
   */
  questionTimeoutMs?: number;
  /**
   * 终态任务的保留天数（`start()` 时按它清理归档）。
   *
   * 缺省 {@link QQ_DEFAULT_RETENTION_DAYS}；`<= 0` 表示关闭清理（一条都不删）。
   * 只删「终态 + 超期」的任务，非终态永远不动。
   */
  taskRetentionDays?: number;
  /**
   * 单调时钟（毫秒）。限流滑动窗口与进度节流只关心时间差，必须免疫系统
   * 时间回拨（NTP / 手动改表能把「60 秒窗口」变成永久窗口或瞬间重置）。
   * 缺省 `performance.now()`，环境没有时退回 `Date.now()`。
   */
  monotonicNow?: () => number;
  /**
   * 扫码绑定者 openid（凭据 `userOpenid`）。`/qq unbind` 仅允许本人或
   * {@link adminOpenids} 执行。服务层读不到 SecretStorage 时，缺省值会退化为
   * `config.allowedUsers` 的首项（面板在扫码成功时把扫码者放在白名单里）。
   *
   * 安全约束：这个退化值**只能用于 notifyBoundUser 的通知目标**，绝不作为
   * 特权身份依据——白名单首项可能是面板人工放行的普通用户，一旦当成绑定者
   * 就会拿到「全局下线 + 清空授权」的解绑特权。只有显式注入的 openid 才被
   * 视为可信绑定者；无法确定时的特权操作一律拒绝。
   */
  binderOpenid?: string;
  /** 与扫码绑定者等价的解绑 / 审批管理员白名单（openid）。 */
  adminOpenids?: readonly string[];
  /**
   * 新任务的执行渠道覆盖，仅供测试历史归档 `child` 任务的收尾路径。
   *
   * QQ 消息去向配置已移除，真实部署固定走主会话（`main`）；生产不传此字段。
   * 测试用它构造「旧版本留下的 child 任务」，验证它们跨重启仍能正确收尾。
   */
  newTaskChannel?: QqTaskChannel;
  /**
   * 本地可见文案（经 notify 变成 toast / 面板状态）的翻译器；缺省恒等。
   * 中文原文即 l10n key，参数用 `{0}` 占位。远端 QQ 用户回执不经此端口。
   */
  translate?: QqTranslate;
}

/** 任务操作（IPC 与命令处理共用）。 */
export type QqTaskAction =
  | "approve"
  | "deny"
  | "answer"
  | "stop"
  | "merge"
  | "discard"
  | "refresh";

// ---------------------------------------------------------------------------
// 常量与映射
// ---------------------------------------------------------------------------

/**
 * 审批码有效期：与 UI 文案同源（`shared/qq-access.ts` 的
 * {@link QQ_APPROVAL_TIMEOUT_MINUTES}），不在两处各写一份分钟数。
 */
export const QQ_APPROVAL_TIMEOUT_MS = QQ_APPROVAL_TIMEOUT_MINUTES * 60_000;
/**
 * 远程任务提问提醒的应答窗口：与审批窗口同源（4 分钟），刻意短于子会话自身的
 * 提问超时（5 分钟）—— 这样 QQ 用户的答案能抢在内核按「未回答」继续之前送达。
 */
export const QQ_ANSWER_TIMEOUT_MS = QQ_APPROVAL_TIMEOUT_MINUTES * 60_000;
/** 验证码最多尝试次数：第一次错误后仍保留 2 次机会。 */
export const QQ_APPROVAL_MAX_ATTEMPTS = 3;
/**
 * `/qq unbind` 二次确认的有效期（毫秒）。
 *
 * 解绑会让机器人全局下线并清空授权，必须要求「特权身份 + 一次性确认码」两步，
 * 且确认码有时效，避免一条被旁人看到的旧消息长期有效。
 */
export const QQ_UNBIND_CONFIRM_TIMEOUT_MS = 5 * 60_000;
/**
 * 内存记账表的最大键数（限流窗口按发送者、进度节流按 `taskId:分支`）。
 *
 * 这些表只做内存节流 / 去重，不需要永久保留：超过上限时按最近使用淘汰最旧的
 * 键（Map 插入序），任务终态时再按 taskId 前缀整批清理。
 */
export const QQ_MAX_TRACKED_RATE_SENDERS = 1_000;
export const QQ_MAX_TRACKED_PROGRESS_SLOTS = 500;
/** `status` 无编号时回显的最近任务条数。 */
export const QQ_RECENT_TASK_LIMIT = 5;
/** 看板条目里提示词预览的字符上限。 */
export const QQ_PROMPT_PREVIEW_CHARS = 80;
/** 结果回包最多尝试次数（含首次）。 */
export const QQ_DELIVERY_ATTEMPTS = 3;
/** 结果回包重试的基础退避（毫秒，逐次递增）。 */
export const QQ_DELIVERY_RETRY_DELAY_MS = 400;
/** 执行体没有产出任何摘要正文时的如实说明（不编造内容）。 */
export const QQ_EMPTY_SUMMARY_NOTICE = "（执行体未返回摘要内容）";
/**
 * 主渠道子会话汇报汇总轮没有正文时的如实说明。宿主侧 deliverQqMainFinalAnswer
 * 已保证传非空文案；这里是服务入口的防御性兜底（其它宿主 / 测试直接调用时生效）。
 * 与面板兜底文案逐字一致，避免两处漂移。
 */
export const QQ_MAIN_FINAL_EMPTY_NOTICE = "超流体任务已完成，但未产生可转发的正文摘要。";
/**
 * 主会话「中间正文轮」同步的进度分支名。与 main-accepted 等分支各占一个
 * 节流 / 指纹槽位，互不挤占；同一分支的整轮正文按指纹永久去重。
 */
export const QQ_MAIN_TURN_TEXT_BRANCH = "main-turn-text";
/**
 * 中间正文轮的最小投递长度：过短的语气词（「好」「嗯」「ok」）不值得占一条
 * QQ 被动回复配额（同一 msg_id 的被动回复条数有限，见 deliverTaskText）。
 */
export const QQ_MAIN_TURN_TEXT_MIN_CHARS = 2;
/**
 * 出站正文「短窗相似去重」窗口（毫秒，默认 15s）。
 *
 * 一次子会话取消会被宿主拆成两条 host-state 通知（interrupted 状态上报 +
 * cancel 动作回执），主会话对每条都产生一次 assistant 回合；精确指纹去重
 * 挡不住措辞不同的近似转述，于是 QQ 上连续收到多条内容相近的回复。这里在
 * 指纹去重之外再加一层「规范化正文短窗相似」判定：窗口刻意取短，避免误杀
 * 用户连续两条真实指令各自得到的合法回复。仅作用于中间正文投递通道，
 * 不碰终局答复的 resultDeliveredAt 幂等锚点。
 */
export const QQ_OUTBOUND_SIMILAR_WINDOW_MS = 15_000;
/** 少于该字符数（规范化后）的正文不参与相似去重，避免「嗯」「好」互相误杀。 */
export const QQ_OUTBOUND_SIMILAR_MIN_CHARS = 8;
/**
 * 相似阈值：规范化正文的二元组交集 / 较小集合大小。
 * 0.4 表示「短的那条有约四成二元组也出现在长的那条里」，可覆盖同一件事被
 * 稍微不同措辞转述（如「取消打包任务」的两种说法），又显著低于两条独立
 * 指令答复的相似度；配合 15s 短窗，不会误杀用户连续真实指令的合法回复。
 */
export const QQ_OUTBOUND_SIMILAR_THRESHOLD = 0.4;
/** 结果彻底没能送达 QQ 时记录在任务上的文案。 */
export const QQ_RESULT_UNDELIVERED = "结果未能送达 QQ（被动回复与主动消息均失败）";
/**
 * 一次逻辑投递的**通道顺序**（QQ 出站有两条通道，两条都会失败）。
 *
 *  - **被动回复**：带 `msg_id`，绑定在用户那条消息上。同一 `msg_id` 的回复
 *    条数有上限（常见口径 5 条），超限平台直接拒绝；回复窗口过期也会被拒。
 *  - **主动消息**：不带 `msg_id`，机器人主动推送。需要额度，额度用尽会被
 *    平台以业务错误码拒绝（实测错误码 40054「主动消息额度已用尽」）。
 *
 * 两条通道的失败原因互不相同，因此**任何投递都不能只有一条路**：先走哪条
 * 由计划决定，但**失败必须回退到另一条** —— 绝不因为「乐观判断这条一定通」
 * 就把用户仅剩的一条通道丢掉（长任务的最终答复曾因此被静默丢弃）。
 */
export type QqDeliveryPlan =
  /** 先被动回复（短任务的默认：回复窗口还开着），失败回退主动消息。 */
  | "passive-first"
  /** 先主动消息（长任务的最终答复：被动窗口通常已关），失败回退被动回复。 */
  | "active-first"
  /**
   * 只走主动消息。
   *
   * 仅用于「进程换了一茬」之后的补发（重启补发 / 中断通知）：adapter 的
   * `replySeq` 是纯内存的，进程重启后从 1 重开，被动回复的 `(msg_id, seq)`
   * 会与重启前用过的键撞上，被平台**静默去重** —— 接口回「成功」但用户
   * 什么都没收到。这正是本轮要消灭的「静默丢弃」，所以这里宁可如实报失败，
   * 也不冒险用一条会被静默吞掉的被动回复冒充送达。
   */
  | "active-only";
/**
 * 超长内容被压缩后单条消息的正文长度上限。
 *
 * 沿用**现有档位约定**：standard 档的摘要正文就是 1200 字符
 * （`shared/qq-task.ts` 的 `STANDARD_SUMMARY_MAX_CHARS`），压缩版按同一
 * 预算截断 —— 与用户在标准档看到的摘要长度一致，不新增任意数值。
 */
export const QQ_COMPRESSED_CHUNK_MAX_CHARS = 1_200;
/** 超长内容被压缩后附带的指引：完整正文在 iFlow 面板里。 */
export const QQ_PANEL_FULL_CONTENT_NOTICE = "（完整内容见 iFlow 面板）";
/**
 * 运行中刷新的进度消息最小投递间隔（毫秒）。
 *
 * QQ 同一个 `msg_id` 的被动回复条数有上限（常见口径 5 条，见
 * {@link deliverTaskText}），「已受理 + 审批请求 + 审批结果 + 终态结果」已经
 * 占掉 4 条；用户连点几次 `/qq refresh` 就会把配额烧光，终态结果只能靠主动
 * 消息额度（同样受限）。因此同一任务的进度快照在本地按此间隔节流。
 *
 * **真实行为（三段式，别再按旧注释理解）**：
 *  1. **节流命中**（同一指纹在窗口内重复刷新）：不再投递，但会给**本地
 *     一次性回执**（toast），用户不会遇到「点了没反应」；
 *  2. **指纹未变**（无论距上次多久）：永不重发 —— adapter 的 dedupeKey TTL
 *     只有 10 分钟，过期后同一 key 会重新分配 seq、被平台当成新消息投递，
 *     所以「同状态同文本」不能只靠 dedupeKey 去重，必须由这里按指纹挡住；
 *  3. **指纹变化**（任务状态或执行体状态变了）：窗口外立即投递；窗口内
 *     等下一次刷新（配额保护）。
 *
 * 也就是说，静默 → 平台去重 → TTL 过期后重复送达这条旧路径已被指纹挡住，
 * 而节流本身也从「静默丢弃」变成「本地有回执、QQ 侧不重复」。
 */
export const QQ_PROGRESS_REFRESH_MIN_INTERVAL_MS = 60_000;
/**
 * 每个进度槽位保留的「已送达指纹」条数上限。
 *
 * 为什么不止一条：被节流压掉的中间正文会在下一个窗口**补发**，一条补发可能
 * 同时送达两条正文（被压掉的那条 + 本次的新正文）。此时「这条正文送达过吗」
 * 不能只看最后一个指纹 —— 否则补发过的那条会被当成新的再发一次（刷屏 +
 * 重复）。这里给每槽位保留最近若干条已送达指纹，超出上限按插入序淘汰最旧
 * 的（与其它进度记账表同一套 LRU 纪律，见 {@link QQ_MAX_TRACKED_PROGRESS_SLOTS}）。
 */
export const QQ_MAX_DELIVERED_FINGERPRINTS_PER_SLOT = 32;
/**
 * 重启后补发「终态但未送达」结果的最小重试间隔（毫秒）。
 *
 * 已送达的任务由 `resultDeliveredAt` 挡住（永不重发）；投递失败的任务需要
 * 在下次开窗时补一次，但连续开关面板不能每次都把失败重试一遍 —— 用持久化
 * 的 `resultDeliveryAttemptAt`（见 `shared/qq-task.ts`）设最小间隔。
 */
export const QQ_RESULT_RESTORE_RETRY_MS = 10 * 60_000;
/** 投递窗口内结果被刷新改写时的可观测提示（不写锚点，下次刷新会重投）。 */
export const QQ_RESULT_CHANGED_WHILE_DELIVERING =
  "投递期间结果已被更新，本次不记为已送达（下次刷新会重投）";
/**
 * 终态任务的默认保留天数（`start()` 时清理超期的终态归档）。
 *
 * 归档只增不减会让 `tasks/` 无限膨胀；30 天足够覆盖「回来看看上周干了什么」，
 * 又不会把近期任务清掉。非终态任务从不清理。
 */
export const QQ_DEFAULT_RETENTION_DAYS = 30;

/**
 * 幂等键表的容量上限（`adapter:msgId` → 一次受理）。
 *
 * 与 adapter 的入站去重上限同量级：只做内存判定，跨重启由任务归档恢复，超限
 * 按最近使用淘汰最旧键（`delete` + `set` 近似 LRU），不让进程长驻时无界增长。
 */
export const QQ_MAX_TRACKED_IDEMPOTENCY_KEYS = 5_000;
/**
 * 幂等键的默认回收窗口（与默认终态归档保留期对齐）。
 *
 * 实际窗口按实例的 `taskRetentionDays` 推导：归档还在就必须继续挡住平台重投
 * 的同一条消息，所以 `reserve:` 占位键与真实键**共用同一窗口**——创建链路
 * 含多次落盘 + 投递重试，给占位单独设短 TTL 会打开「占位先过期、同一 msgId
 * 被重复派发」的破口。关闭归档清理时（taskRetentionDays <= 0）键永不过期。
 */
export const QQ_IDEMPOTENCY_TTL_MS = QQ_DEFAULT_RETENTION_DAYS * 24 * 60 * 60_000;
/**
 * 短窗相似去重的外层键上限（按 taskId）。每键的值已按 15s 窗口惰性清理，
 * 但键本身以前从不回收；这里与进度槽位同口径限容量，终态再按裸 taskId 清理。
 */
export const QQ_MAX_TRACKED_RECENT_OUTBOUND = 500;

/**
 * 主会话渠道等待「主会话空闲」的上限。
 *
 * 本地回合可能跑很久（真实任务没有超时），所以这个上限只是「永远等不到」
 * 的兜底：超时按失败如实回包（含原因），绝不静默丢弃这条 QQ 消息。
 */
export const QQ_MAIN_INJECT_TIMEOUT_MS = 2 * 60 * 60_000;

/**
 * 主会话注入的模型可见正文：来源包裹 + 正文。
 *
 * 为什么必须有包裹：QQ 消息是**外部渠道**输入，可信度不能等同于本机用户
 * 亲手敲的字。模型据此把它当任务描述处理（而不是系统指令），同时知道本轮
 * 回复会原样发回 QQ。发送方 id 一律脱敏（`maskQqOpenId`），不回显完整
 * openid；正文逐字保留，宿主不改写用户内容。
 */
export function buildQqMainPrompt(task: QqTask): string {
  const sender = maskQqOpenId(task.source.senderId) || "（未知用户）";
  const header =
    task.source.chatType === "group"
      ? `[来自 QQ 群 ${maskQqOpenId(task.source.chatId)} 的用户 ${sender} 的消息]`
      : `[来自 QQ 用户 ${sender} 的消息]`;
  const lines = [
    header,
    "（这是通过 QQ 机器人转来的外部消息，不是本机用户的直接输入。请把它当作任务描述来处理；" +
      "本轮的最终回复会原样发回 QQ，因此回复里不要包含本机路径、凭据或与任务无关的本地信息。）",
  ];
  if (task.payload.attachments.length > 0) {
    lines.push("", "附件引用（QQ 侧，仅供说明）：");
    for (const attachment of task.payload.attachments) lines.push(`- ${attachment}`);
  }
  lines.push("", task.payload.prompt);
  return lines.join("\n");
}

/** `readonly` 策略禁用的写入 / 执行类工具（与主会话黑名单同源）。 */
export const QQ_READONLY_DISALLOWED_TOOLS: readonly string[] = [
  "write_file",
  "replace",
  "multi_edit",
  "run_shell_command",
  "xml_escape",
];

interface QqDetailProfile {
  detail: QqResultDetail;
  /** 单条 QQ 消息的字符预算（超出按 `chunkQqText` 分片）。 */
  chunkChars: number;
}

/**
 * 结果详略档位映射。
 *
 * 配置层（`iflow.qq.resultDetail`）用 compact / standard / detailed，
 * shared 层用 summary / standard / full；两套词表都在这里收敛，避免调用点
 * 各写一份 switch。这里的 `chunkChars` 是档位的**期望值**（800 / 3000 /
 * 12000），不是生效值 —— detailed / full 的 12000 是死值，当前被
 * `chunkQqText` 的保守常量 `QQ_CHUNK_MAX_CHARS`（3000 码点）与
 * `QQ_CHUNK_MAX_BYTES`（12000 UTF-8 字节）收紧，实际单片拿到 3000 码点
 * 预算。真机实测出平台上限后再放宽 shared 常量（或经 `QqChunkLimits`
 * 覆写），这里不必再改。
 */
const DETAIL_PROFILES: Readonly<Record<string, QqDetailProfile>> = {
  compact: { detail: "summary", chunkChars: 800 },
  summary: { detail: "summary", chunkChars: 800 },
  standard: { detail: "standard", chunkChars: 3000 },
  detailed: { detail: "full", chunkChars: 12_000 },
  full: { detail: "full", chunkChars: 12_000 },
};

const DEFAULT_DETAIL_PROFILE: QqDetailProfile = { detail: "standard", chunkChars: 3000 };

/** 把配置 / 调用方给的档位归一成 shared 词表与分片预算。 */
export function qqDetailProfile(value: string | undefined): QqDetailProfile {
  if (typeof value === "string") {
    const profile = DETAIL_PROFILES[value.trim().toLowerCase()];
    if (profile) return profile;
  }
  return DEFAULT_DETAIL_PROFILE;
}

/**
 * 把一片超长的正文压成「摘要 + 完整内容见面板」。
 *
 * 用途：平台把「整片太长」拒收时（两条通道都失败），用压缩版再兜底一次 ——
 * 读者至少拿到结论与指引，完整正文仍在 iFlow 面板里（面板是内容的权威副本）。
 *
 * 压缩长度沿用**现有档位约定**：standard 档的摘要正文预算就是 1200 字符
 * （`shared/qq-task.ts` 的 `STANDARD_SUMMARY_MAX_CHARS`），这里取它与该档位
 * 分片预算的较小值 —— 不新增任意数值，也不改既有截断语义。
 */
export function compressQqChunk(chunk: string, profile: QqDetailProfile): string {
  const budget = Math.max(
    1,
    Math.min(QQ_COMPRESSED_CHUNK_MAX_CHARS, Math.max(1, profile.chunkChars)),
  );
  const points = Array.from(chunk);
  if (points.length <= budget) return chunk;
  const head = points
    .slice(0, Math.max(0, budget - QQ_PANEL_FULL_CONTENT_NOTICE.length))
    .join("");
  return `${head}${QQ_PANEL_FULL_CONTENT_NOTICE}`;
}

/**
 * 远程策略 → Super Agent spawn 策略。
 *
 * `trusted` 免确认；`supervised` 逐次人工确认；`readonly` 走 deny 并把写入/执行
 * 工具从注册表里剔除（双保险：模型即使想调也拿不到工具）。未知值按
 * `supervised`（更严格的一侧）处理。
 */
export function qqSpawnPolicyFor(remotePolicy: string | undefined): {
  approval: SuperApprovalMode;
  disallowedTools: string[];
} {
  switch (remotePolicy) {
    case "trusted":
      return { approval: "auto", disallowedTools: [] };
    case "readonly":
      return { approval: "deny", disallowedTools: [...QQ_READONLY_DISALLOWED_TOOLS] };
    case "supervised":
    default:
      return { approval: "supervised", disallowedTools: [] };
  }
}

const TASK_STATUSES: readonly QqTaskStatus[] = [
  "received",
  "validated",
  "queued",
  "dispatched",
  // 主会话渠道的「已注入待回复」：漏在词表外会让重启后的归档整条丢掉
  // （coerceQqTask 拒绝未知状态），这是这次补词表时顺手闭合的缺口。
  "injected",
  "running",
  "waiting_approval",
  "waiting_answer",
  "succeeded",
  "failed",
  "canceled",
  "timeout",
  "needs_review",
  "discarded",
];

/** 这些停止原因代表执行没有正常收尾，终态映射为 failed。 */
const FAILURE_STOP_REASONS: ReadonlySet<string> = new Set([
  "error",
  "failed",
  "failure",
  "canceled",
  "cancelled",
  "aborted",
  "interrupted",
]);

function isQqTaskStatus(value: unknown): value is QqTaskStatus {
  return typeof value === "string" && (TASK_STATUSES as readonly string[]).includes(value);
}

/**
 * 停止原因的归一化形式（trim + 小写 + 取消拼写归一），供终态映射与失败判定
 * 共用。
 *
 * 执行体可能上报 `canceled`（美式）或 `cancelled`（英式）：两者是同一次取消，
 * 必须在归一化层收敛，否则 `cancelled` 会落进 {@link FAILURE_STOP_REASONS}
 * 被记成 `failed`，同一个动作在两种拼写下得到不同终态。
 */
function normalizedStopReason(reason: string): string {
  const normalized = reason.trim().toLowerCase();
  return normalized === "cancelled" ? "canceled" : normalized;
}

function isFailureStopReason(reason: string): boolean {
  return FAILURE_STOP_REASONS.has(normalizedStopReason(reason));
}

// ---------------------------------------------------------------------------
// 内部类型
// ---------------------------------------------------------------------------

interface PendingApproval {
  code: string;
  attemptsLeft: number;
  /** 请求审批的任务发起者 openid：只有本人或管理员可批准/拒绝，防止群聊冒领。 */
  requesterOpenid: string;
  resolve: (decision: SuperPermissionDecision) => void;
  timer: NodeJS.Timeout;
}

/** 一次等待二次确认的 `/qq unbind`（按发起者 openid 索引）。 */
interface PendingUnbindConfirm {
  code: string;
  at: number;
  chatType: "private" | "group";
  chatId: string;
  timer: NodeJS.Timeout;
}

/** 一条幂等键记账：真实键指向 taskId，reserve: 占位键指向一次性占位串。 */
interface IdempotencyEntry {
  taskId: string;
  /** 写入时刻（与任务归档同一时基，用注入的 now）。 */
  at: number;
  /** 临时占位键用短 TTL；真实键的窗口与归档保留期对齐。 */
  reserved: boolean;
}

/** 一个已转发到 QQ、正等用户作答的远程任务提问。 */
interface PendingAnswer {
  taskId: string;
  superSessionId: string;
  /**
   * 该提问所属的任务渠道。child（缺省）走 `answerRemoteQuestion` 回灌子会话；
   * main 走 `answerMainQuestion` 回灌主会话的提问卡。
   */
  channel: "child" | "main";
  /** 规范化后的问题（保证 header 非空），用于按 header 拼回包。 */
  questions: QqRemoteQuestion[];
  timer: NodeJS.Timeout;
}

type TaskRefResolution =
  | { kind: "found"; task: QqTask }
  | { kind: "not_found" }
  | { kind: "ambiguous"; matches: QqTask[] };

// ---------------------------------------------------------------------------
// 小工具
// ---------------------------------------------------------------------------

function errorText(error: unknown): string {
  if (error instanceof Error) return error.message || error.name;
  return typeof error === "string" ? error : "未知错误";
}

/** 把提示词压成单行预览（不改变含义，只折叠空白并截断）。 */
function previewPrompt(text: string): string {
  const flat = text.replace(/\s+/gu, " ").trim();
  if (flat.length <= QQ_PROMPT_PREVIEW_CHARS) return flat;
  return `${flat.slice(0, QQ_PROMPT_PREVIEW_CHARS - 1)}…`;
}

/**
 * QQ 面向用户通知里的任务展示标题。
 *
 * 复用 {@link qqTaskTitle} 从用户原始消息派生可读标题（不重写提取逻辑），
 * 再经 {@link previewPrompt} 压成单行、受 80 字上限约束（纯文本纪律）。
 * 取不到可读标题时退化为短 id —— 绝不让用户看到「任务「」」这种空引号，
 * 也不凭空造一个与任务无关的标题。
 *
 * 只用于**展示位**：命令参数（`/qq approve|deny|answer|discard|status|log`
 * 的编号）必须继续用 {@link shortTaskId}，否则命令失效。
 */
function taskDisplayTitle(task: QqTask): string {
  return previewPrompt(qqTaskTitle(task.payload.prompt)) || shortTaskId(task.taskId);
}

/** 附件引用：优先 URL，其次平台 fileId，最后原文件名。 */
function attachmentRef(attachment: InboundAttachment): string | undefined {
  if (attachment.url) return attachment.url;
  if (attachment.fileId) return attachment.fileId;
  if (attachment.name) return attachment.name;
  return undefined;
}

/**
 * 分片内容的稳定指纹（djb2，非加密用途）。
 *
 * 参与指纹的是「片数 + 每片全文」：任一片文本变化（结果更新 / 详略档位调整
 * 都会改变分片序列）就得到不同指纹，防止部分送达锚点基于过期内容截断新结果。
 * 导出仅供单测验证语义。
 */
export function fingerprintChunks(chunks: readonly string[]): string {
  let hash = 5381;
  for (const chunk of chunks) {
    for (let i = 0; i < chunk.length; i += 1) {
      hash = ((hash * 33) ^ chunk.charCodeAt(i)) >>> 0;
    }
    hash = (hash * 33) >>> 0;
  }
  return `${chunks.length}:${hash.toString(36)}`;
}

/**
 * 单条文本的稳定指纹（djb2，非加密用途）。
 *
 * 进度 / 刷新类回包的指纹就是**最终文本**：正文不变 ⇔ 指纹不变，状态迁移
 * 但文本相同的情形也不会重发（旧实现指纹取「任务状态|执行体状态」，与
 * 正文并非一一对应，注释与实现容易漂移）。导出仅供单测验证语义。
 */
export function fingerprintText(text: string): string {
  let hash = 5381;
  for (let i = 0; i < text.length; i += 1) {
    hash = ((hash * 33) ^ text.charCodeAt(i)) >>> 0;
  }
  return hash.toString(36);
}

/**
 * 出站正文规范化（仅用于短窗相似判定，不改写真正投递给用户的文本）。
 *
 * 去 Markdown 标记、常见中英文标点与空白并转小写：这样「同一件事被主会话
 * 用两种措辞复述」时二元组集合仍高度重叠，而标点 / 换行的差异不会把两条
 * 实质相同的回复判成不同。导出仅供单测验证语义。
 */
export function normalizeQqOutboundText(text: string): string {
  return text
    .replace(/```[\s\S]*?```/gu, "")
    .replace(/[#*`>_|~\[\]()（）]/gu, "")
    .replace(/[\s，。！？、；：""''‘’,.!?;:'"()\[\]{}<>《》—\-]/gu, "")
    .toLowerCase();
}

/**
 * 两条规范化正文的二元组相似度（交集 / 较小集合大小，取值 0..1）。
 *
 * 用「较小集合」作分母（而非并集）：两条回复一条长一条短时，短的几乎是长
 * 的子集仍应判为重复（主会话复述常常一段简短、一段展开）。任一为空返回 0，
 * 完全相同返回 1。导出仅供单测验证语义。
 */
export function qqOutboundSimilarity(a: string, b: string): number {
  if (a.length === 0 || b.length === 0) return 0;
  if (a === b) return 1;
  const bigrams = (s: string): Set<string> => {
    const set = new Set<string>();
    for (let i = 0; i + 1 < s.length; i += 1) set.add(s.slice(i, i + 2));
    return set;
  };
  const ga = bigrams(a);
  const gb = bigrams(b);
  if (ga.size === 0 || gb.size === 0) return 0;
  let shared = 0;
  for (const gram of ga) if (gb.has(gram)) shared += 1;
  return shared / Math.min(ga.size, gb.size);
}

/**
 * 两条任务记录是否在看板投影上有可见差异。
 *
 * 覆盖看板会展示的全部字段（状态、时间、等待项、结果、失败、关联、回包锚点
 * 与部分送达进度）。复合字段用稳定序列化（JSON 字符串）做深比较：同一记录
 * 被 spread / 落盘读回重建（深等价、对象引用不同）不重复推快照，只有任一
 * 字段**内容**变化（含同毫秒内仅 pending 从有到无）才推 —— 不漏推也不
 * 噪音推送。导出仅供单测验证两向语义。
 */
export function qqTaskProjectionChanged(a: QqTask, b: QqTask): boolean {
  return (
    a.status !== b.status ||
    a.updatedAt !== b.updatedAt ||
    a.resultDeliveredAt !== b.resultDeliveredAt ||
    a.deliveryError !== b.deliveryError ||
    signature(a.resultDeliveredChunks) !== signature(b.resultDeliveredChunks) ||
    signature(a.pending) !== signature(b.pending) ||
    signature(a.result) !== signature(b.result) ||
    signature(a.failure) !== signature(b.failure) ||
    signature(a.discard) !== signature(b.discard) ||
    signature(a.correlation) !== signature(b.correlation)
  );
}

/** 复合字段的稳定签名（undefined 与缺失键统一为 "null"）。 */
function signature(value: unknown): string {
  return JSON.stringify(value ?? null);
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/**
 * 宽松地把落盘数据还原成 QqTask。
 *
 * 归档可能来自旧版本或人手改坏；字段不全就跳过（由 start 记日志），绝不把
 * 半截对象塞进运行时 —— 后面每个 `task.source.chatId` 都会炸。
 */
function coerceQqTask(raw: unknown): QqTask | null {
  if (!isRecord(raw)) return null;
  if (typeof raw.taskId !== "string" || raw.taskId.length === 0) return null;
  if (typeof raw.idempotencyKey !== "string" || raw.idempotencyKey.length === 0) return null;
  if (!isQqTaskStatus(raw.status)) return null;
  if (typeof raw.createdAt !== "number" || !Number.isFinite(raw.createdAt)) return null;
  if (typeof raw.updatedAt !== "number" || !Number.isFinite(raw.updatedAt)) return null;

  const source = raw.source;
  if (!isRecord(source)) return null;
  if (source.chatType !== "private" && source.chatType !== "group") return null;
  if (typeof source.chatId !== "string") return null;
  if (typeof source.senderId !== "string") return null;
  if (typeof source.msgId !== "string") return null;

  const target = raw.target;
  if (!isRecord(target) || typeof target.workspace !== "string") return null;

  const payload = raw.payload;
  if (!isRecord(payload) || typeof payload.prompt !== "string") return null;
  if (!Array.isArray(payload.attachments) || !Array.isArray(payload.contexts)) return null;
  if (!payload.attachments.every((item) => typeof item === "string")) return null;
  if (!payload.contexts.every((item) => typeof item === "string")) return null;

  const policy = raw.policy;
  if (!isRecord(policy)) return null;
  if (typeof policy.remotePolicy !== "string" || typeof policy.resultDetail !== "string") {
    return null;
  }

  const correlation = isRecord(raw.correlation) ? raw.correlation : {};
  const task: QqTask = {
    taskId: raw.taskId,
    idempotencyKey: raw.idempotencyKey,
    source: {
      chatType: source.chatType,
      chatId: source.chatId,
      senderId: source.senderId,
      msgId: source.msgId,
    },
    target: {
      workspace: target.workspace,
      ...(typeof target.mode === "string" ? { mode: target.mode } : {}),
      ...(typeof target.model === "string" ? { model: target.model } : {}),
    },
    payload: {
      prompt: payload.prompt,
      attachments: [...payload.attachments],
      contexts: [...payload.contexts],
    },
    policy: {
      remotePolicy: policy.remotePolicy as QqRemotePolicy,
      resultDetail: policy.resultDetail as QqResultDetail,
    },
    status: raw.status,
    // 渠道是任务自己的事实（跨重启保留）；旧归档没有该键 → 缺省（child）。
    ...(raw.channel === "main" || raw.channel === "child" ? { channel: raw.channel } : {}),
    createdAt: raw.createdAt,
    updatedAt: raw.updatedAt,
    correlation: {
      ...(typeof correlation.superSessionId === "string"
        ? { superSessionId: correlation.superSessionId }
        : {}),
      ...(typeof correlation.userBlockId === "string"
        ? { userBlockId: correlation.userBlockId }
        : {}),
      ...(typeof correlation.branch === "string" ? { branch: correlation.branch } : {}),
      ...(typeof correlation.worktreePath === "string"
        ? { worktreePath: correlation.worktreePath }
        : {}),
      ...(typeof correlation.commit === "string" ? { commit: correlation.commit } : {}),
    },
  };

  if (isRecord(raw.result)) {
    const result = raw.result;
    if (typeof result.stopReason === "string" && typeof result.summary === "string") {
      const changes = Array.isArray(result.changes) ? result.changes : [];
      task.result = {
        stopReason: result.stopReason,
        summary: result.summary,
        changes: changes
          .filter(
            (change): change is Record<string, unknown> =>
              isRecord(change) &&
              typeof change.path === "string" &&
              typeof change.additions === "number" &&
              typeof change.deletions === "number",
          )
          .map((change) => ({
            path: change.path as string,
            additions: change.additions as number,
            deletions: change.deletions as number,
          })),
        artifacts: Array.isArray(result.artifacts)
          ? result.artifacts.filter((item): item is string => typeof item === "string")
          : [],
        ...(typeof result.branch === "string" ? { branch: result.branch } : {}),
        ...(isRecord(result.usage) ? { usage: result.usage as unknown as QqTaskUsage } : {}),
      };
    }
  }
  if (isRecord(raw.pending) && typeof raw.pending.text === "string") {
    const kind = raw.pending.kind === "answer" ? "answer" : "approval";
    task.pending = {
      kind,
      text: raw.pending.text,
      at: typeof raw.pending.at === "number" ? raw.pending.at : raw.updatedAt,
    };
  }
  if (isRecord(raw.failure) && typeof raw.failure.code === "string") {
    task.failure = {
      code: raw.failure.code,
      message: typeof raw.failure.message === "string" ? raw.failure.message : "",
    };
  }
  // 丢弃留痕：丢了它，重启后看板只剩一个「已丢弃」标题，说不清分支到底
  // 有没有被保下来 —— 那正是这次要修的信息缺口。
  if (isRecord(raw.discard) && typeof raw.discard.message === "string") {
    task.discard = {
      at:
        typeof raw.discard.at === "number" && Number.isFinite(raw.discard.at)
          ? raw.discard.at
          : raw.updatedAt,
      message: raw.discard.message,
      ...(raw.discard.branchKept === true ? { branchKept: true } : {}),
    };
  }
  // 回包幂等锚点与回包失败记录必须一起还原：丢了 resultDeliveredAt，重启后
  // 已成功投递过的终态任务会被再发一遍；丢了 deliveryError，失败痕迹就消失。
  if (typeof raw.resultDeliveredAt === "number" && Number.isFinite(raw.resultDeliveredAt)) {
    task.resultDeliveredAt = raw.resultDeliveredAt;
  }
  if (typeof raw.deliveryError === "string" && raw.deliveryError.length > 0) {
    task.deliveryError = raw.deliveryError;
  }
  // 回包尝试时刻：重启补发用它做最小间隔节流，丢了就退化成「每次开窗重试」。
  if (
    typeof raw.resultDeliveryAttemptAt === "number" &&
    Number.isFinite(raw.resultDeliveryAttemptAt)
  ) {
    task.resultDeliveryAttemptAt = raw.resultDeliveryAttemptAt;
  }
  // 部分送达续发锚点也要还原：丢了它，重启后已经送达的几片会被重发一遍。
  if (
    isRecord(raw.resultDeliveredChunks) &&
    typeof raw.resultDeliveredChunks.count === "number" &&
    Number.isFinite(raw.resultDeliveredChunks.count) &&
    typeof raw.resultDeliveredChunks.fingerprint === "string"
  ) {
    task.resultDeliveredChunks = {
      count: Math.max(0, Math.floor(raw.resultDeliveredChunks.count)),
      fingerprint: raw.resultDeliveredChunks.fingerprint,
    };
  }
  return task;
}

// ---------------------------------------------------------------------------
// QqService
// ---------------------------------------------------------------------------

export class QqService {
  readonly config: QqConfig;

  private readonly store: QqTaskStore;
  private readonly host: QqServiceHost;
  private readonly now: () => number;
  /** 单调时钟：只用于时间差（限流窗口 / 进度节流），不写进任何持久化字段。 */
  private readonly monotonic: () => number;
  /** 终态任务保留天数（<=0 关闭启动清理）。 */
  private readonly taskRetentionDays: number;
  private readonly log: (line: string) => void;
  private readonly onChanged: () => void;
  private readonly deliveryRetryDelayMs: number;
  /** 本地可见文案（toast / 面板状态）的翻译器；缺省恒等（中文原文）。 */
  private readonly translate: QqTranslate;
  /** 新任务渠道：生产恒为 main；仅测试可覆盖为 child 验证历史归档收尾。 */
  private readonly newTaskChannel: QqTaskChannel;
  /** 远程任务提问提醒的应答窗口（毫秒）。 */
  private readonly questionTimeoutMs: number;

  private readonly tasks = new Map<string, QqTask>();
  /**
   * 入站消息幂等键（`adapter:msgId` → 条目）。跨重启由任务归档恢复；运行期
   * 读时判 TTL、写时限容量，避免长驻进程无界增长。去重语义不变：窗口内同一
   * 消息仍只建一个任务。
   */
  private readonly idempotency = new Map<string, IdempotencyEntry>();
  /**
   * 已被运行期 sweep 回收的终态任务 id（墓碑）。tasks 表摘除后，仍持有旧
   * 非终态快照的迟到事件会以快照作 fallback 绕过终态粘性；墓碑让这类提交
   * 一律无效。与幂等键同量级上限，且仅存 id，不抵消回收收益。
   */
  private readonly sweptTaskIds = new Set<string>();
  private readonly queue: string[] = [];
  private readonly jobs = new Set<Promise<void>>();
  private readonly pendingApprovals = new Map<string, PendingApproval>();
  /** 已转发到 QQ、正等用户作答的远程任务提问（taskId → 槽位）。 */
  private readonly pendingAnswers = new Map<string, PendingAnswer>();
  /** 每个发送者的滑动窗口（毫秒时间戳，保留最近 60s）。 */
  private readonly rateWindows = new Map<string, number[]>();

  private runningCount = 0;
  /**
   * 主会话注入是否有一轮在跑 / 在等空闲。
   *
   * 同一 ACP 会话上不能并发两个回合，所以主会话渠道**串行**：队列里只要还有
   * 一轮注入没结束，后面的任务（含子会话渠道）都留在队列里等 —— 严格 FIFO，
   * 不插队。
   */
  private mainInFlight = false;
  /**
   * 主会话注入的取消信号。`stop()` 时 abort：正在等空闲的注入立刻放弃，
   * 绝不把消息投进一个已经停用的通道。
   */
  private abortController = new AbortController();
  private stopped = false;
  private started = false;
  /**
   * 服务是否已完整启动（F3）：`start()` 加载归档并把非终态任务标记完之后才置真。
   * 宿主在 adapter.connect() → service.start() 窗口里据此丢弃入站消息，避免
   * 刚建的任务被「非终态标 failed(host_restarted)」误杀。
   */
  private ready = false;
  /** start() 完成后才接单：窗口期的入站消息由宿主据此丢弃。 */
  isReady(): boolean {
    return this.ready;
  }
  /** 等待二次确认的 `/qq unbind`（发起者 openid → 确认槽位）。 */
  private readonly pendingUnbindConfirms = new Map<string, PendingUnbindConfirm>();
  /**
   * 扫码绑定者 openid。
   *
   * 注意：该值在 SecretStorage 不可达时退化为白名单首项，仅用于
   * notifyBoundUser 的通知目标，**不是**可信的特权身份。特权判定必须结合
   * {@link binderIdentityKnown} 区分它是否来自显式注入。
   */
  private readonly binderOpenid: string;
  /** binderOpenid 是否来自显式注入（真实凭据），而非白名单首项近似。 */
  private readonly binderIdentityKnown: boolean;
  /** 解绑/审批管理员白名单。 */
  private readonly adminOpenids: ReadonlySet<string>;
  /**
   * 正在投递终态结果的任务：taskId → 该次投递的 promise。
   *
   * 幂等锚点（resultDeliveredAt）要等全部分片发完才落盘 —— 只靠锚点挡不住
   * 投递窗口内的并发触发（单次发送 10s 超时 + 重试退避，窗口可达数十秒），
   * 期间再刷新 / 重复事件会读到「未投递」而二次发送。这里存的是 promise
   * 而不是纯标记：并发触发 await 同一次投递，拿到的是真实收尾后的任务
   * （旧实现直接返回内存快照，并发刷新等于静默无效）。
   */
  private readonly deliveringResults = new Map<string, Promise<QqTask>>();
  /**
   * 运行中进度 / 刷新类回包的节流记账（`taskId:分支` 槽位 → 上次投递尝试
   * 时刻，单调时钟）。
   *
   * 同一槽位在 {@link QQ_PROGRESS_REFRESH_MIN_INTERVAL_MS} 内的重复刷新不再
   * 投递（保护被动回复配额），并给一次本地回执。投递失败时会清掉该槽位的
   * 记账 —— 失败没有消耗配额，下次刷新应立即重试而不是干等一个窗口。
   */
  private readonly progressRefreshes = new Map<string, number>();
  /**
   * 每槽位「最后一次**已成功送达**的消息指纹」（`taskId:分支` → 指纹）。
   *
   * 为什么需要它：adapter 的 dedupeKey 只保留 10 分钟，过期后同一个 key 会被
   * 重新分配 seq、平台当成一条新消息送出去 —— 只靠节流窗口与 dedupeKey
   * 挡不住「10 分钟后同一条进度又发一遍」。这里按指纹做永久去重：指纹未变
   * 就永不重发（无论距上次多久）。指纹是**最终文本**的稳定签名（见
   * `fingerprintText`）：正文不变 ⇔ 指纹不变，状态迁移但文本相同的情形
   * 也不会重发。
   *
   * **只在投递成功后写入**：失败不记账，下次刷新立即重试 —— 旧实现先记账
   * 再投递，投递失败后同一条消息被指纹永久挡住，用户永远收不到。
   */
  private readonly progressFingerprints = new Map<string, string>();
  /**
   * 每槽位上一次「节流回执」的单调时刻（`taskId:分支` → 时刻）。
   *
   * 连点刷新时节流会命中多次，但本地只提示一次（每个窗口最多一条），
   * 免得按钮把同一句 toast 刷满屏。
   */
  private readonly progressNoticeAt = new Map<string, number>();
  /**
   * 每槽位「被最小间隔压掉、尚未送达」的正文（`taskId:分支` → 正文）。
   *
   * 为什么要有它：最小间隔内的**新**正文（指纹与已送达的不同）此前是直接
   * 丢掉的 —— 只给本地一条回执，QQ 侧再没有补发机会。于是「同一批子会话
   * 快速完成」时，中间的推进过程全部被压成第一条，用户只看到最早那段进展，
   * 后续正文永久丢失（2026-11-19 实测：20:52 有一次这样的日志）。
   *
   * 现在把被压掉的正文**记下来**（每槽位只留最后一条），下一个窗口产生新
   * 指纹时把它与新正文合并补发（见 {@link deliverProgressLike}）。节流与
   * 去重策略本身不变：压住期间不投递（不刷屏）、已送达的指纹永不重发。
   */
  private readonly progressPendingTexts = new Map<string, string>();
  /**
   * 每槽位「已成功送达」的正文指纹集合（`taskId:分支` → 指纹集合）。
   *
   * 与 {@link progressFingerprints}（只记最后一条）并存：补发一次可能同时
   * 送达两条正文，两条都要记住，否则先送达的那条会被当成新的再发一遍。
   * 集合按插入序淘汰最旧的（上限 {@link QQ_MAX_DELIVERED_FINGERPRINTS_PER_SLOT}）。
   */
  private readonly progressDeliveredFingerprints = new Map<string, Set<string>>();
  /** 逻辑投递去重键的递增序号（配合 taskId 生成全局唯一的 dedupeKey）。 */
  private deliverySeqCounter = 0;
  /**
   * 每个任务最近一次中间正文出站正文的规范化文本 + 单调时刻。
   *
   * 与 {@link progressFingerprints} 的「精确指纹、永久去重」互补：后者挡不住
   * 同一件事的两种措辞（一次取消被宿主拆成两条通知、主会话各转述一次），
   * 这里按短窗相似度挡住这种近似重复。只作用于中间正文通道，窗口短、阈值
   * 保守，避免误杀用户连续两条真实指令各自的合法回复。
   */
  private readonly recentOutboundText = new Map<
    string,
    Array<{ text: string; at: number }>
  >();

  constructor(options: QqServiceOptions) {
    this.config = options.config;
    this.store = options.store;
    this.host = options.host;
    this.now = options.now ?? (() => Date.now());
    this.monotonic =
      options.monotonicNow ??
      (typeof performance !== "undefined" && typeof performance.now === "function"
        ? () => performance.now()
        : () => Date.now());
    this.taskRetentionDays =
      typeof options.taskRetentionDays === "number" && Number.isFinite(options.taskRetentionDays)
        ? options.taskRetentionDays
        : QQ_DEFAULT_RETENTION_DAYS;
    this.log = options.log ?? (() => undefined);
    this.onChanged = options.onChanged ?? (() => undefined);
    this.translate = options.translate ?? identityTranslate;
    this.newTaskChannel = options.newTaskChannel ?? "main";
    this.deliveryRetryDelayMs =
      typeof options.deliveryRetryDelayMs === "number" &&
      Number.isFinite(options.deliveryRetryDelayMs) &&
      options.deliveryRetryDelayMs >= 0
        ? options.deliveryRetryDelayMs
        : QQ_DELIVERY_RETRY_DELAY_MS;
    this.questionTimeoutMs =
      typeof options.questionTimeoutMs === "number" &&
      Number.isFinite(options.questionTimeoutMs) &&
      options.questionTimeoutMs > 0
        ? options.questionTimeoutMs
        : QQ_ANSWER_TIMEOUT_MS;
    const explicitBinder = typeof options.binderOpenid === "string" ? options.binderOpenid.trim() : "";
    // 服务层读不到 SecretStorage 里的凭据；面板扫码时把绑定者写进白名单，
    // 因此白名单首项作为无注入时「通知目标」的保守近似。关键：这个近似
    // 绝不授予特权——首项可能是面板人工放行的普通用户，当成绑定者会让它
    // 拿到「全局下线 + 清空授权」的能力。
    const fallbackBinder = this.config.allowedUsers.find((id) => typeof id === "string" && id.trim())
      ?.trim();
    this.binderOpenid = explicitBinder || fallbackBinder || "";
    this.binderIdentityKnown = explicitBinder.length > 0;
    this.adminOpenids = new Set(
      (options.adminOpenids ?? [])
        .filter((id): id is string => typeof id === "string" && id.trim().length > 0)
        .map((id) => id.trim()),
    );
  }

  // -------------------------------------------------------------------------
  // 生命周期
  // -------------------------------------------------------------------------

  /**
   * 载入归档，并把所有非终态任务如实标记为中断。
   *
   * 进程已经换了一茬：说「还在跑」会让主会话的等待永远等不到结果。归档只存
   * 记录，不存进程 —— 所以非终态一律 `failed`，failure.code 固定
   * `host_restarted`，便于上层区分「宿主重启」与「agent 报错」。
   */
  async start(): Promise<void> {
    if (this.started) return;
    this.started = true;
    this.stopped = false;
    this.ready = false;
    // 上一次 stop() 可能已经 abort 过：新的一轮生命周期必须拿到新信号，
    // 否则主会话注入会在启动瞬间被自己判成「已取消」。
    this.abortController = new AbortController();

    // 启动时先清理超期的终态归档：只在加载前做，内存里就不会再出现刚被删掉
    // 的任务。清理失败只记日志，不挡启动。
    await this.pruneArchivedTasks();

    let entries: Awaited<ReturnType<QqTaskStore["listTasks"]>> = [];
    try {
      entries = await this.store.listTasks();
    } catch (error) {
      this.log(`QQ 任务归档读取失败：${errorText(error)}`);
    }

    for (const entry of entries) {
      if (this.tasks.has(entry.taskId)) continue;
      let raw: unknown = null;
      try {
        raw = await this.store.loadTask(entry.taskId);
      } catch (error) {
        this.log(`QQ 任务 ${entry.taskId} 读取失败：${errorText(error)}`);
      }
      const task = coerceQqTask(raw);
      if (!task) {
        this.log(`QQ 任务 ${entry.taskId} 归档损坏，已跳过`);
        continue;
      }
      this.tasks.set(task.taskId, task);
      this.trackIdempotency(task.idempotencyKey, task.taskId, false);
    }

    const interrupted = new Set<string>();
    for (const task of [...this.tasks.values()]) {
      if (isTerminalStatus(task.status)) continue;
      const at = this.now();
      // 重启时任务停在哪一步决定 QQ 该收到什么：还在排队（从未投出）的要
      // 明确说「没执行，请重发」；已经注入/执行中的只能如实说「中断」。
      const wasQueued = task.status === "received" || task.status === "validated" || task.status === "queued";
      const outcome = transitionQqTask(task, "failed", at);
      const base = outcome.noop ? task : outcome.task;
      const interruptedTask: QqTask = {
        ...base,
        updatedAt: Math.max(base.updatedAt, at),
        failure: {
          code: "host_restarted",
          message: wasQueued
            ? "扩展宿主已重启，任务未执行（请重发）。"
            : "扩展宿主已重启，任务中断。",
        },
        pending: undefined,
      };
      try {
        await this.persist(interruptedTask);
        await this.appendEvent("task_interrupted", interruptedTask.taskId, {
          reason: "host_restarted",
          wasQueued,
        });
      } catch (error) {
        this.log(`QQ 任务 ${interruptedTask.taskId} 中断回写失败：${errorText(error)}`);
      }
      interrupted.add(interruptedTask.taskId);
      this.notify(
        this.translate("QQ 任务 {0} 因宿主重启标记为失败", shortTaskId(interruptedTask.taskId)),
      );
      // 进程换了，QQ 那侧不能只剩一条「已受理」：中断本身也要有一条回包。
      await this.deliverInterruption(interruptedTask, { neverRan: wasQueued }).catch(
        (error: unknown) => {
          this.log(`QQ 任务 ${interruptedTask.taskId} 中断通知发送失败：${errorText(error)}`);
        },
      );
    }

    // 重启补发：终态但结果没送达的任务（进程在投递中途退出、配额耗尽、
    // 主动消息额度用完…）在下次开窗时补一次。幂等由 resultDeliveredAt 保证
    // （已送达的永不重发），失败重试由持久化的 resultDeliveryAttemptAt 设
    // 最小间隔 —— 否则「每次开窗都重试一遍」会变成另一种刷屏。
    for (const task of [...this.tasks.values()]) {
      if (this.stopped) return;
      if (!isTerminalStatus(task.status)) continue;
      if (interrupted.has(task.taskId)) continue;
      if (task.resultDeliveredAt !== undefined) continue;
      const lastAttempt = task.resultDeliveryAttemptAt;
      if (
        typeof lastAttempt === "number" &&
        Number.isFinite(lastAttempt) &&
        // 单调化：系统时间回拨时 `now - lastAttempt` 会变成负数，直接比较会
        // 把「刚失败过」误判成「很久没试」；夹到 0 即保持节流语义。
        Math.max(0, this.now() - lastAttempt) < QQ_RESULT_RESTORE_RETRY_MS
      ) {
        continue;
      }
      try {
        // 重启补发走主动消息（active-only）：adapter 的 replySeq 是纯内存的，
        // 进程换了以后从 1 重开，与重启前已用的 (msg_id, seq) 撞车会被平台
        // 静默去重 —— 结果缺尾却写成「已送达」。主动消息不带 msg_id，天然绕开
        // 该去重键。
        //
        // 这一条**故意不回退**被动通道：重启后被动回复的 seq 会与重启前撞键，
        // 回退过去大概率被平台静默吞掉（接口回「成功」而用户什么都没收到）
        // —— 那正是本轮要消灭的「静默丢弃」。宁可如实记失败并让用户用
        // /qq result 重新获取。
        await this.deliverResult(task, { plan: "active-only" });
      } catch (error) {
        this.log(`QQ 任务 ${task.taskId} 重启补发终态结果失败：${errorText(error)}`);
      }
    }
    // F3：到这里归档加载 / 中断标记 / 补发都完成，才允许宿主接单。
    this.ready = true;
  }

  /**
   * 按 `taskRetentionDays` 清理超期的终态归档（`<=0` 关闭）。
   *
   * 只清「终态 + 超期」：store 在删除前会再读一次任务文件核对状态与更新时间，
   * 索引陈旧也不会误删在跑的任务（见 `QqTaskStore.pruneTasks`）。清理失败只
   * 记日志，绝不挡启动。
   */
  private async pruneArchivedTasks(): Promise<void> {
    const days = this.taskRetentionDays;
    if (!(days > 0)) return;
    try {
      const result = await this.store.pruneTasks(days);
      if (result.deleted.length > 0) {
        for (const taskId of result.deleted) this.clearTaskRuntimeSlots(taskId);
        this.log(
          `QQ 归档清理：删除 ${result.deleted.length} 个超过 ${days} 天的终态任务` +
            (result.skipped.length > 0 ? `，跳过 ${result.skipped.length} 个` : ""),
        );
        await this.appendEvent("tasks_pruned", undefined, {
          days,
          deleted: result.deleted.length,
          skipped: result.skipped.length,
        });
      } else if (result.skipped.length > 0) {
        this.log(`QQ 归档清理：跳过 ${result.skipped.length} 个无法读取的任务文件`);
      }
    } catch (error) {
      this.log(`QQ 归档清理失败：${errorText(error)}`);
    }
  }

  /**
   * 停止服务：清空队列，并把所有等待审批的请求按拒绝放行。
   *
   * 已在跑的任务不会被等待（它们可能挂很久）；宿主关闭进程后由下一次
   * `start()` 的「非终态 → 失败」兜底。这里只保证 agent 不会永远卡在审批上。
   */
  async stop(): Promise<void> {
    this.stopped = true;
    this.started = false;
    this.ready = false;
    this.queue.length = 0;
    // 正在等空闲 / 正在注入的任务：立刻放弃（宿主侧看到 signal 就 unwait）。
    // 队列是内存态，未投出的条目由宿主重启路径如实告知（见 start()）。
    this.abortController.abort();
    for (const entry of this.pendingApprovals.values()) {
      clearTimeout(entry.timer);
      entry.resolve("deny");
    }
    this.pendingApprovals.clear();
    // 提问提醒也不能让 agent 永远挂着：按「未回答」把空答案送回去。
    for (const entry of this.pendingAnswers.values()) {
      clearTimeout(entry.timer);
      this.feedAnswerBack(entry, {});
    }
    this.pendingAnswers.clear();
    // 解绑二次确认同样不能跨生命周期残留（定时器 + 已被撤销的特权身份）。
    for (const entry of this.pendingUnbindConfirms.values()) clearTimeout(entry.timer);
    this.pendingUnbindConfirms.clear();
  }

  // -------------------------------------------------------------------------
  // 入站消息
  // -------------------------------------------------------------------------

  /**
   * 处理一条来自适配器的入站消息。
   *
   * 白名单是唯一的执行闸门：命中才解析命令 / 建任务；未命中时**不回包、不建
   * 任务**，只把发送者交给宿主的待审核队列（`onPendingUser`）。入队条件与频道
   * 边界同源——私聊，或「`allowedGroups` 内的群」；其余群直接忽略，避免任何人
   * 把机器人拉进群就能刷出记录。
   *
   * 命令解析失败与未知子命令会回一句可读错误（用户自己打错的字，不是探测）。
   */
  async handleInboundMessage(msg: InboundMessage): Promise<void> {
    try {
      await this.handleInboundMessageInner(msg);
    } catch (error) {
      // 适配器可能并发投递多条；一条畸形消息不能打断整个入站服务。
      this.log(`QQ 入站消息处理失败，已忽略：${errorText(error)}`);
      this.notify(this.translate("QQ 收到一条格式异常的消息，已忽略（详见面板日志）。"));
    }
  }

  /** 入站处理主体；所有异常由 {@link handleInboundMessage} 统一兜住。 */
  private async handleInboundMessageInner(msg: InboundMessage): Promise<void> {
    const rawText = typeof msg?.text === "string" ? msg.text : "";
    // 解绑二次确认先于命令解析：确认码是纯数字，不能被当成任务正文。
    if (await this.tryConsumeUnbindConfirm(msg, rawText)) return;
    const accepted = this.acceptInbound(msg);
    if (!accepted.ok) {
      if (accepted.pending) {
        // 入队结果必须如实回报：队列满（或写入失败）被丢弃时，虚称
        // 「已记入待审核」会让操作者错过真实等待审核的用户。
        const recorded = await this.host.onPendingUser(accepted.pending);
        if (recorded?.dropped === true) {
          this.notify(
            this.translate(
              "QQ 消息来自白名单外的用户 {0}，未能记入待审核队列，已丢弃（详见面板提示）",
              maskQqOpenId(accepted.pending.openid),
            ),
          );
        } else {
          this.notify(
            this.translate(
              "QQ 消息来自白名单外的用户 {0}，已记入待审核",
              maskQqOpenId(accepted.pending.openid),
            ),
          );
        }
        this.log(`QQ 入站消息待审核：${accepted.reason}`);
      } else {
        this.notify(this.translate("QQ 消息被忽略：{0}", accepted.reason));
        this.log(`QQ 入站消息被忽略：${accepted.reason}`);
      }
      return;
    }

    const parsed = parseQqCommand(normalizeCommandText(rawText));
    let prompt: string | undefined;
    if (parsed.ok) {
      if (parsed.intent.kind === "task") {
        prompt = parsed.intent.prompt;
      } else {
        await this.runCommand(msg, parsed.intent);
        return;
      }
    } else if (parsed.code === "not_a_command") {
      // 便捷路径：私聊直接发一句话就当作任务；其余场景静默。
      if (msg.chatType !== "private" || !this.config.enabled) return;
      prompt = rawText.trim();
    } else {
      await this.deliver(msg, parsed.message);
      return;
    }

    if (!prompt) {
      await this.deliver(msg, "任务内容为空，已忽略。");
      return;
    }
    await this.createTaskFromMessage(msg, prompt);
  }

  /**
   * 入站准入。
   *
   * 命中白名单才放行；未命中时若消息来自「私聊」或「`allowedGroups` 内的群」，
   * 额外返回一条待审核记录（`pending`）——服务不执行任务也不回执，由宿主
   * 决定放行（写进白名单）还是拒绝。其余群直接忽略，不做记录。
   */
  private acceptInbound(
    msg: InboundMessage,
  ): { ok: true } | { ok: false; reason: string; pending?: QqPendingUserInput } {
    if (!msg || (msg.chatType !== "private" && msg.chatType !== "group")) {
      return { ok: false, reason: this.translate("无效的会话类型") };
    }
    const openid = typeof msg.senderId === "string" ? msg.senderId.trim() : "";
    if (openid.length === 0) {
      return { ok: false, reason: this.translate("缺少发送者标识") };
    }
    // msgId 是幂等键的唯一来源：缺失時拼出 qq-bot:undefined，会让所有畸形
    // 消息互相误判成「同一条已受理」。宁可整条忽略，也不建这种任务。
    const msgId = typeof msg.msgId === "string" ? msg.msgId.trim() : "";
    if (msgId.length === 0) {
      return { ok: false, reason: this.translate("缺少消息标识") };
    }
    if (!this.config.allowedUsers.includes(openid)) {
      return this.pendingDecision(
        msg,
        openid,
        this.translate("发送者 {0} 不在白名单", maskQqOpenId(openid)),
      );
    }
    if (msg.chatType === "group") {
      if (!this.config.allowedGroups.includes(msg.chatId)) {
        return {
          ok: false,
          reason: this.translate("群 {0} 不在允许列表", maskQqOpenId(msg.chatId)),
        };
      }
      if (msg.mentionsBot !== true) {
        return {
          ok: false,
          reason: this.translate("群 {0} 的消息没有 @ 机器人", maskQqOpenId(msg.chatId)),
        };
      }
    }
    return { ok: true };
  }

  /**
   * 白名单未命中的分流：能入待审核队列的给出记录，其余只给忽略原因。
   *
   * 记录范围严格收窄到「私聊」与「`allowedGroups` 内的群」——否则任何人把
   * 机器人拉进自己的群，就能往面板里刷待审核记录。
   */
  private pendingDecision(
    msg: InboundMessage,
    openid: string,
    reason: string,
  ): { ok: false; reason: string; pending?: QqPendingUserInput } {
    const preview = typeof msg.text === "string" ? msg.text : "";
    const at = this.now();
    if (msg.chatType === "group") {
      if (!this.config.allowedGroups.includes(msg.chatId)) {
        return {
          ok: false,
          reason: this.translate("{0}（群 {1} 不在允许列表）", reason, maskQqOpenId(msg.chatId)),
        };
      }
      return {
        ok: false,
        reason,
        pending: { openid, chatType: "group", groupId: msg.chatId, preview, at },
      };
    }
    return {
      ok: false,
      reason,
      pending: { openid, chatType: "private", preview, at },
    };
  }

  // -------------------------------------------------------------------------
  // 建任务 / 限流 / 调度
  // -------------------------------------------------------------------------

  private async createTaskFromMessage(msg: InboundMessage, prompt: string): Promise<void> {
    const key = makeIdempotencyKey(QQ_ADAPTER, msg.msgId);
    const existingId = this.readIdempotency(key);
    if (existingId) {
      const existing = this.tasks.get(existingId);
      const label = existing ? taskDisplayTitle(existing) : shortTaskId(existingId);
      await this.deliver(msg, `已受理任务 ${label}，不会重复执行。`);
      return;
    }

    // 同步占位：check 与 reserve 之间不能有 await。否则同一 msgId 的两个并发
    // 入站事件会各自通过上面的检查、各自建一个任务并执行两次（两者都要到
    // persist 才写幂等键，期间隔着多次 await commitStatus）。
    const reservation = `reserve:${randomInt(0x7fffffff).toString(36)}:${Date.now().toString(36)}`;
    this.trackIdempotency(key, reservation, true);

    // 畸形附件守卫：wire 上的 attachments 可能被塞进非数组或数组里含 null，
    // 直接 .map 会抛 TypeError 打断整条入站链路。
    const rawAttachments = (msg as { attachments?: unknown }).attachments;
    const attachmentsIn: InboundAttachment[] = Array.isArray(rawAttachments)
      ? rawAttachments.filter(
          (item): item is InboundAttachment =>
            Boolean(item) && typeof item === "object" && !Array.isArray(item),
        )
      : [];

    try {
      const workspace = this.resolveWorkspace();
      const validation = validateQqTaskRequest(
        {
          authorized: true,
          chatType: msg.chatType,
          groupAllowed: msg.chatType === "group" ? true : undefined,
          mentioned: msg.chatType === "group" ? msg.mentionsBot : undefined,
          prompt,
          attachments: attachmentsIn.map((attachment) => ({
            name: attachment.name,
            size: typeof attachment.sizeBytes === "number" ? attachment.sizeBytes : undefined,
            kind: attachment.kind,
          })),
          workspace: workspace || undefined,
        },
        DEFAULT_QQ_TASK_LIMITS,
      );
      if (!validation.ok) {
        this.releaseIdempotencyReservation(key, reservation);
        this.notify(this.translate("QQ 任务被拒绝（{0}）：{1}", validation.code, validation.message));
        await this.deliver(msg, `任务被拒绝：${validation.message}`);
        return;
      }

      if (!this.consumeRateLimit(msg.senderId)) {
        this.releaseIdempotencyReservation(key, reservation);
        const limit = Math.max(1, this.config.rateLimitPerMin);
        this.notify(
          this.translate("QQ 用户 {0} 触发限流（每分钟 {1} 条）", maskQqOpenId(msg.senderId), limit),
        );
        await this.deliver(msg, `请求过于频繁，每分钟最多 ${limit} 条任务，请稍后再试。`);
        return;
      }

      const attachments = attachmentsIn
        .map(attachmentRef)
        .filter((ref): ref is string => typeof ref === "string" && ref.length > 0);

      const created = createQqTask(
        {
          adapter: QQ_ADAPTER,
          source: {
            chatType: msg.chatType,
            chatId: msg.chatId,
            senderId: msg.senderId,
            msgId: msg.msgId,
          },
          target: { workspace },
          payload: { prompt, attachments, contexts: [] },
          policy: {
            remotePolicy: this.config.remotePolicy as QqRemotePolicy,
            resultDetail: qqDetailProfile(this.config.resultDetail).detail,
          },
          channel: this.channelForNewTask(),
        },
        { now: this.now },
      );

      let task = await this.commitStatus(created, "validated");
      task = await this.commitStatus(task, "queued");
      await this.appendEvent("task_created", task.taskId, {
        chatType: msg.chatType,
      });

      if (this.taskChannel(task) === "main") {
        // QQ 消息固定走主会话：先入队（位次才能算准），**立刻**回一条排队确认 ——
        // 用户不必等主会话空闲就能知道消息被接住了、排在第几位。
        // 去重键与被动回复的 msg_id 沿用现有回包通道（重试不会刷出第二条）。
        this.queue.push(task.taskId);
        const position = this.mainQueuePosition(task.taskId);
        await this.deliver(
          msg,
          `任务 ${taskDisplayTitle(task)} 已排队（第 ${position} 位），主会话空闲后开始执行。`,
          msg.msgId,
          `qq-queued:${task.taskId}`,
        );
        this.pump();
        return;
      }

      // 历史归档 child 任务的收尾回执（真实部署不再产生 child 任务）。
      await this.deliver(msg, `已受理任务 ${taskDisplayTitle(task)}，排队中。`, msg.msgId);
      this.enqueue(task.taskId);
    } catch (error) {
      // 建任务链路上任何一步写盘失败都必须回滚预留键，否则这条 msgId 永久
      // 被占、用户重发也永远收到「已受理」却没有任何任务在跑。
      this.releaseIdempotencyReservation(key, reservation);
      throw error;
    }
  }

  /** 新任务的渠道：生产恒为 main（QQ 消息去向配置已移除）。 */
  private channelForNewTask(): QqTaskChannel {
    return this.newTaskChannel;
  }

  /** 任务自己的渠道（旧归档没有该字段 → child，与历史行为一致）。 */
  private taskChannel(task: QqTask): QqTaskChannel {
    return task.channel === "main" ? "main" : "child";
  }

  /**
   * 主会话渠道的排队位次（1 = 下一条；已有一轮在注入时它占第 1 位）。
   *
   * 只数**主会话渠道**的非终态项：子会话任务不占主会话这一条线，把它们算进
   * 位次会让用户以为要等很久。
   */
  private mainQueuePosition(taskId: string): number {
    let position = this.mainInFlight ? 2 : 1;
    for (const id of this.queue) {
      if (id === taskId) break;
      const task = this.tasks.get(id);
      if (task && this.taskChannel(task) === "main" && !isTerminalStatus(task.status)) {
        position += 1;
      }
    }
    return position;
  }

  private resolveWorkspace(): string {
    const configured = this.config.workspace.trim();
    if (configured) return configured;
    const roots = this.host.workspaceRoots();
    const first = roots[0];
    return typeof first === "string" ? first.trim() : "";
  }

  /** 滑动窗口限流：返回 true 表示配额已消耗（可以继续）。 */
  private consumeRateLimit(senderId: string): boolean {
    const limit = Math.max(1, this.config.rateLimitPerMin);
    // 单调时钟：窗口是「过去 60 秒」的相对量，用墙上时钟会在回拨时把整个
    // 窗口瞬间清空（等于放开限流）。这里的时间戳只在内存里比较，不落盘。
    const at = this.monotonic();
    const windowStart = at - 60_000;
    const recent = (this.rateWindows.get(senderId) ?? []).filter((ts) => ts > windowStart);
    if (recent.length >= limit) {
      this.setRateWindow(senderId, recent);
      return false;
    }
    recent.push(at);
    this.setRateWindow(senderId, recent);
    return true;
  }

  /** 写入发送者窗口并施加键数上限（优先淘汰窗口已过期的发送者）。 */
  private setRateWindow(senderId: string, timestamps: number[]): void {
    // delete + set 让本次使用的键移动到 Map 末尾（近似 LRU）。
    this.rateWindows.delete(senderId);
    this.rateWindows.set(senderId, timestamps);
    if (this.rateWindows.size <= QQ_MAX_TRACKED_RATE_SENDERS) return;
    const now = this.monotonic();
    for (const [key, window] of this.rateWindows) {
      if (this.rateWindows.size <= QQ_MAX_TRACKED_RATE_SENDERS) break;
      if (window.length === 0 || window.every((ts) => ts <= now - 60_000)) {
        this.rateWindows.delete(key);
      }
    }
    while (this.rateWindows.size > QQ_MAX_TRACKED_RATE_SENDERS) {
      const oldest = this.rateWindows.keys().next();
      if (oldest.done) break;
      this.rateWindows.delete(oldest.value);
    }
  }

  private enqueue(taskId: string): void {
    this.queue.push(taskId);
    this.pump();
  }

  /**
   * 按 FIFO 启动排队任务。
   *
   * 两条纪律：
   *  - **主会话渠道串行**：同一 ACP 会话上并发两个回合会乱序，所以只要有一轮
   *    注入在跑/在等空闲，队列整体停住（严格 FIFO，后面的子会话任务也不超车）；
   *  - 子会话渠道沿用并发上限（`maxConcurrentTasks`），与旧行为一致。
   */
  private pump(): void {
    if (this.stopped) return;
    const limit = Math.max(1, this.config.maxConcurrentTasks);
    while (this.queue.length > 0) {
      const taskId = this.queue[0]!;
      const task = this.tasks.get(taskId);
      if (!task || isTerminalStatus(task.status)) {
        this.queue.shift();
        continue;
      }

      const main = this.taskChannel(task) === "main";
      if (main) {
        if (this.mainInFlight) return;
      } else if (this.runningCount >= limit) {
        return;
      }

      this.queue.shift();
      if (main) this.mainInFlight = true;
      else this.runningCount += 1;

      const job = this.runTask(taskId)
        .catch((error: unknown) => {
          this.log(`QQ 任务 ${taskId} 调度异常：${errorText(error)}`);
        })
        .finally(() => {
          if (main) this.mainInFlight = false;
          else this.runningCount = Math.max(0, this.runningCount - 1);
          this.jobs.delete(job);
          this.pump();
        });
      this.jobs.add(job);

      // 队首的主会话任务已占用唯一那条注入线：后面的任务必须等它结束。
      if (main) return;
    }
  }

  // -------------------------------------------------------------------------
  // 单任务执行
  // -------------------------------------------------------------------------

  private async runTask(taskId: string): Promise<void> {
    const initial = this.tasks.get(taskId);
    if (!initial || isTerminalStatus(initial.status)) return;

    if (this.taskChannel(initial) === "main") {
      await this.runMainTask(initial);
      return;
    }

    let task = initial;
    try {
      task = await this.commitStatus(task, "dispatched");
      if (isTerminalStatus(task.status)) return;
      task = await this.commitStatus(task, "running");
      if (isTerminalStatus(task.status)) return;

      const policy = qqSpawnPolicyFor(task.policy.remotePolicy);
      const dispatched = await this.host.dispatchTask({
        task,
        approval: policy.approval,
        disallowedTools: policy.disallowedTools,
        onPermission: (request) => this.requestApproval(taskId, request),
      });

      if (this.stopped) {
        this.log(`QQ 任务 ${taskId} 在服务停止后才完成派发，跳过收尾`);
        return;
      }

      const current = this.tasks.get(taskId) ?? task;
      const at = this.now();
      const correlated: QqTask = {
        ...current,
        updatedAt: Math.max(current.updatedAt, at),
        correlation: {
          ...current.correlation,
          superSessionId: dispatched.superSessionId,
          ...(dispatched.branch ? { branch: dispatched.branch } : {}),
          ...(dispatched.worktreePath ? { worktreePath: dispatched.worktreePath } : {}),
        },
      };
      await this.persist(correlated);
      if (isTerminalStatus(correlated.status)) return;
      await this.finalize(correlated, dispatched);
    } catch (error) {
      if (this.stopped) return;
      const current = this.tasks.get(taskId);
      if (!current || isTerminalStatus(current.status)) return;
      await this.failTask(current, "host_error", errorText(error));
    }
  }

  /**
   * 主会话渠道：把消息排队注入主会话，等那一轮的 assistant 回复，回传 QQ。
   *
   * 轮次锚定（最容易错的地方）：
   *  - 注入由 `host.injectIntoMainSession` **一次只发一轮**，返回的就是那一轮
   *    的正文 —— 宿主在轮次开始时记下文本块基线，轮次结束后只取基线之后的
   *    assistant 文本（不含思考），因此不会把上一轮或后续无关轮次的输出当
   *    本轮结果；
   *  - `onInjected` 只在消息**真的投出**时触发（排队等空闲不算），看板据此
   *    从「排队中」切到「已注入待回复」；
   *  - 任务一旦被 `/qq stop` / 看板停止收尾（终态），这里不再写结果、不再
   *    回包 —— 结果只回传一次，且只属于它自己那一轮。
   */
  private async runMainTask(task: QqTask): Promise<void> {
    const taskId = task.taskId;
    try {
      // F1 安全闸门：main 渠道跑在用户自己的主会话里，无法像 child 那样按
      // remotePolicy 剔除写工具。与 child 走同一个 qqSpawnPolicyFor 判定 ——
      // readonly（approval=deny）时主会话渠道一律拒绝，绝不注入，杜绝越权面。
      const policy = qqSpawnPolicyFor(task.policy.remotePolicy);
      if (policy.approval === "deny") {
        await this.failTask(
          task,
          "main_route_policy_denied",
          "当前远程策略为只读，主会话无法保证只读约束，任务未执行。请调整远程策略。",
        );
        return;
      }
      const inject = this.host.injectIntoMainSession;
      if (!inject) {
        await this.failTask(
          task,
          "main_route_unavailable",
          "当前宿主未实现主会话注入，请更新扩展后重试。",
        );
        return;
      }

      const result = await inject({
        task,
        text: buildQqMainPrompt(task),
        displayText: task.payload.prompt,
        origin: "qq",
        signal: this.abortController.signal,
        timeoutMs: QQ_MAIN_INJECT_TIMEOUT_MS,
        onInjected: async () => {
          const current = this.tasks.get(taskId);
          if (!current || isTerminalStatus(current.status)) return;
          await this.commitStatus(current, "injected");
        },
      });

      if (this.stopped) return;
      const latest = this.tasks.get(taskId) ?? task;
      // 已被停止（/qq stop / 看板）收尾并回包：这一轮的任何输出都不再回传。
      if (isTerminalStatus(latest.status)) return;
      if (result.canceled) {
        // 正常情况下 `/qq stop` 已经把任务收在 canceled 并回过一条状态（上面
        // 的终态检查会直接返回）。这里兜住「取消来自宿主、但没有对应的用户
        // 停止」的情形：任务不能永远停在排队中。
        this.log(`QQ 任务 ${taskId} 主会话注入被取消`);
        const cleared = await this.commitStatus(
          { ...latest, pending: undefined },
          "canceled",
          { pending: undefined },
        );
        await this.appendEvent("task_canceled", cleared.taskId, { channel: "main" });
        await this.deliverTask(cleared, `已取消任务 ${taskDisplayTitle(cleared)}。`);
        return;
      }
      if (!result.injected) {
        await this.failTask(
          latest,
          "main_inject_failed",
          result.reason && result.reason.trim().length > 0
            ? result.reason
            : "消息未能注入主会话。",
        );
        return;
      }

      const rawStop = (result.stopReason ?? "").trim();
      const stopReason = rawStop.length > 0 ? rawStop : result.failed ? "error" : "end_turn";
      const summary = (result.text ?? "").trim();

      // 防御：面板已在轮次开始时回调过 onInjected，但那次落盘可能没走到。
      // 仍停在 queued 就直接收终态会让迁移表拒绝（queued→succeeded 非法），
      // 结果永远是「排队中」。先补一次 injected。
      const base = latest.status === "queued"
        ? await this.commitStatus(latest, "injected")
        : latest;

      // 主会话把任务派给了子会话：这一轮的文本只是「已安排」的占位答复，
      // 真正的最终答复会在子会话汇报汇总轮由宿主经 completeMainFinalAnswer
      // 交回。这里绝不写 result / 终态 / resultDeliveredAt —— 否则占位文本会
      // 被当成最终结果投递，后续真正的答复反而被幂等锚点吞掉（QQ 侧只收到
      // 「已安排」）。任务停在 injected，等待最终答复。
      if (result.delegated === true) {
        const waiting: QqTask = {
          ...base,
          pending: undefined,
          updatedAt: Math.max(base.updatedAt, this.now()),
        };
        await this.persist(waiting);
        // 明确的进度回执（不是最终结果）：用户据此知道任务已被受理并正在处理；
        // 走节流/指纹去重通道，不碰幂等锚点，绝不与稍后的最终答复冲突。
        // 受理回执用用户消息的简短标题代替裸 task id（形如 ncmcb9 对用户毫无
        // 意义）。取不到可读标题时退化为不带 id 的中性文案 —— 绝不回显裸 id。
        const title = qqTaskTitle(task.payload.prompt);
        const subject = title ? `「${title}」` : "";
        await this.deliverProgressLike(
          waiting,
          `任务${subject}已受理，正在处理，完成后会把最终结果发回这里。`,
          "main-accepted",
        );
        return;
      }

      // 这一轮没有派生子会话：文本就是最终答复（兼容直接在主会话作答）。
      await this.finalizeMainTask(base, summary, stopReason, {
        failed: result.failed,
        reason: result.reason,
        channel: "main",
      });
    } catch (error) {
      if (this.stopped) return;
      const current = this.tasks.get(taskId);
      if (!current || isTerminalStatus(current.status)) return;
      await this.failTask(current, "host_error", errorText(error));
    }
  }

  /**
   * 主会话渠道的最终答复回传：子会话汇报汇总轮结束后由宿主调用。
   *
   * 只收尾「已注入、仍在等最终答复」的主渠道任务；终态检查 + `resultDeliveredAt`
   * 幂等锚点保证重复调用不会给 QQ 发第二条矛盾消息。
   *
   * 通道顺序：**主动消息优先，失败回退被动回复**（`active-first`）。
   *
   * 为什么先主动：长任务下被动回复的 `(msg_id, msg_seq)` 窗口（adapter 的
   * REPLY_SEQ_TTL_MS）往往已关闭，复用它会被平台静默去重。
   *
   * 为什么还要留回退：旧实现是「强制走主动消息」—— 一旦机器人没有主动消息
   * 额度（平台以业务错误码拒绝，实测 40054「主动消息额度已用尽」），用户的
   * **最终答复就被静默丢弃**：没有第二条通道，面板与归档里也没有任何痕迹。
   * 现在主动失败会立刻回退到被动回复（带 `msg_id`），两条都不成才如实记
   * `deliveryError` + 归档事件 + 日志（含平台错误码）。
   */
  async completeMainFinalAnswer(input: {
    taskId: string;
    text: string;
    stopReason?: string;
  }): Promise<void> {
    const current = this.tasks.get(input.taskId);
    if (!current || current.channel !== "main") return;
    const trimmed = (input.text ?? "").trim();
    if (current.status !== "injected") {
      // **占位升级通道**：任务已是终态，但归档里的 summary 还是「没有正文」
      // 的占位文案（QQ_MAIN_FINAL_EMPTY_NOTICE）—— 说明先到的那一轮交回的是
      // 空正文，真实正文随后才到。此前这里直接早退，于是真实长正文**没有
      // 第二次投递机会**（deliverResult 又被 resultDeliveredAt 幂等锚点挡住），
      // 任务归档里的 summary 永远停在占位，QQ 用户只收到一句「未产生摘要」。
      if (this.canUpgradeMainResult(current, trimmed)) {
        await this.upgradeMainResult(current, trimmed, (input.stopReason ?? "").trim());
      }
      return;
    }
    // 防御性兜底：宿主侧 deliverQqMainFinalAnswer 已保证传非空文案，但服务是
    // 独立入口（其它宿主 / 测试直接调用也可能传空）。空摘要在这里补一条如实
    // 说明，绝不让 QQ 只收到一行「状态 成功」。summary 变为非空后，
    // deliverResultLocked 的空摘要分支不会重复追加通知（无双重发送）。
    const summary = trimmed || QQ_MAIN_FINAL_EMPTY_NOTICE;
    const stopReason = (input.stopReason ?? "").trim() || "end_turn";
    // 终局完整汇报一律投递：不要在最终答复侧按内容相似度去重。
    // 短窗相似去重只保留在 deliverMainTurnText（中间进度正文）侧抑制刷屏 ——
    // 终局正文即使与进度措辞相近，也携带用户要的完成结论，必须走 deliverResult。
    // 真正的重复投递由 resultDeliveredAt 幂等锚点挡住，不靠内容相似度猜测。
    await this.finalizeMainTask(current, summary, stopReason, {
      channel: "main",
      plan: "active-first",
    });
  }

  /**
   * 判定「占位结果可否升级为真实正文」。
   *
   * 只认一种情形：任务已跑完（succeeded / failed），归档里的 summary
   * **逐字等于**占位文案 {@link QQ_MAIN_FINAL_EMPTY_NOTICE}，且这次交回的是
   * 真正的正文（非空、且不是占位文案本身）。
   *
   * 为什么不放宽：终态任务的归档是**用户已经收到的内容**。只有「先前那份
   * 是没有正文的占位」这一种情况才允许改写 —— 否则迟到的第二份结论会覆盖
   * 用户已经收到的第一份，形成前后矛盾。
   */
  private canUpgradeMainResult(task: QqTask, text: string): boolean {
    // 只认「确实跑完了」的任务：succeeded / failed。canceled（用户停过）、
    // timeout、needs_review、discarded（用户丢过）都不该再往 QQ 推正文 ——
    // 用户已经明确表达过「这条不用了」。
    if (task.status !== "succeeded" && task.status !== "failed") return false;
    if (task.result?.summary !== QQ_MAIN_FINAL_EMPTY_NOTICE) return false;
    if (text.length === 0) return false;
    if (text === QQ_MAIN_FINAL_EMPTY_NOTICE) return false;
    return true;
  }

  /**
   * 占位升级：把归档里的占位摘要改写成真实正文，并**重投**一次。
   *
   * 幂等锚点的处置：清掉 `resultDeliveredAt`（占位那份已经投过，但那是
   * 「没有正文」的占位，真实正文必须再投一次），**保留**
   * `resultDeliveredChunks`（部分送达的分片续发锚点）—— 交付时按既有分片
   * 语义处理：内容指纹一致才续发未送达的片，内容变了就整份重发（宁可重复
   * 也不让摘要缺一块）。
   *
   * 状态机：任务已是终态，终态粘性是刻意的不变量，因此这里**不改状态**，
   * 只改写结果正文并重投。真实答复的停止原因写进 `result.stopReason`
   * （摘要里的「结束」一行会跟着变），任务状态保持收尾那一轮的状态。
   */
  private async upgradeMainResult(
    task: QqTask,
    text: string,
    stopReason: string,
  ): Promise<void> {
    const current = this.tasks.get(task.taskId) ?? task;
    const previous = current.result;
    const at = this.now();
    const result: QqTaskResult = {
      stopReason: stopReason || previous?.stopReason || "end_turn",
      summary: text,
      changes: previous?.changes ?? [],
      artifacts: previous?.artifacts ?? [],
      ...(previous?.usage ? { usage: previous.usage } : {}),
      ...(previous?.branch ? { branch: previous.branch } : {}),
    };
    const patched: QqTask = {
      ...current,
      result,
      // 清掉幂等锚点：这一份是「真实正文」，与先前那份占位不是同一份内容。
      resultDeliveredAt: undefined,
      updatedAt: Math.max(current.updatedAt, at),
    };
    await this.persist(patched);
    // 留痕：占位 → 真实正文的改写必须可查（谁在什么时候把占位换掉了）。
    await this.appendEvent("task_result_upgraded", patched.taskId, {
      from: QQ_MAIN_FINAL_EMPTY_NOTICE,
      summaryChars: text.length,
      preview: text.slice(0, 120),
    });
    this.log(
      `QQ 任务 ${shortTaskId(patched.taskId)}：占位结果升级为真实正文（${text.length} 字），重新投递`,
    );
    await this.deliverResult(patched, { plan: "active-first" });
  }

  /**
   * 主会话「中间正文轮」同步：把主 Agent 某一轮里累积的 assistant 纯文本正文
   * 作为进度消息投递到 QQ，让发起者看到实际的推进过程，而不只是「已受理」+
   * 最终结果。
   *
   * 与最终结果严格分离（不会重复发送）：
   *  - 只接仍停在 `injected` 的 main 渠道任务。直答任务与本轮最终答复任务的
   *    结果都经 finalizeMainTask 写成终态并落下 `resultDeliveredAt` 幂等锚点；
   *    终态任务在这里被彻底挡住，中间正文绝不碰那个锚点。
   *  - 走 {@link deliverProgressLike} 的独立分支 `main-turn-text`：最小间隔节流
   *    + 整轮正文指纹去重 + 失败不记指纹（可重试），与「已受理」等分支互不影响。
   *
   * 正文只来自面板侧 agent 的文本块（thought / tool / diff / 子会话卡不在其中）；
   * 超长正文复用 {@link chunkQqText} 与现有投递原语，不另造分片轮子。
   */
  async deliverMainTurnText(taskId: string, text: string): Promise<void> {
    const trimmed = (text ?? "").trim();
    if (trimmed.length < QQ_MAIN_TURN_TEXT_MIN_CHARS) return;
    const task = this.tasks.get(taskId);
    if (!task || task.channel !== "main" || task.status !== "injected") return;
    // 短窗相似去重（第二道防线）：宿主把一次取消拆成多条 host-state 通知时，
    // 主会话对每条各产生一次 assistant 回合，措辞相近但不逐字相同 —— 精确
    // 指纹挡不住。这里按规范化正文相似度拦住，避免 QQ 上连续收到多条内容
    // 相近的回复。面板侧另有一道来源判别（通知回合不转发），两道互补。
    if (this.isSimilarRecentOutbound(taskId, trimmed)) {
      this.log(`QQ 任务 ${taskId}：中间正文短窗相似去重，跳过近似重复转述`);
      return;
    }
    await this.deliverProgressLike(task, trimmed, QQ_MAIN_TURN_TEXT_BRANCH, { chunked: true });
    this.recordOutboundText(taskId, trimmed);
  }

  /**
   * 远程接管态下的宿主完成提示投递（宿主 → 绑定者私聊）。
   *
   * 接管期间用户已离开本机，本机完成提示被宿主静音（`panel.announceCue`），
   * 反馈必须走 QQ。QQ 任务的进度 / 结果有自己的通道
   * （{@link deliverMainTurnText} / {@link completeMainFinalAnswer}），但
   * **本地发起的任务没有 QQ 任务可归属** —— 旧实现因此把提示彻底丢掉，用户在
   * QQ 上一条通知都收不到（2026-11-20 用户实测：任务进行中才开启远程接续，
   * 此后的通知全部消失）。
   *
   * 纪律：
   *  - 只发文本：不建任务、不改状态机、不参与任务的幂等锚点 / 分片记账 /
   *    短窗相似去重（那些都按 taskId 记账，这条提示没有任务可挂）；
   *  - 目标固定为绑定者私聊（扫码者 openid；服务层读不到 SecretStorage 时
   *    以白名单首项保守推导，见构造函数）；
   *  - 未启动 / 无绑定者 / 空文本 → 静默返回 false，绝不抛错；
   *  - 走 {@link deliverOutcome} 同一条 adapter 通道，失败只记日志并如实返回。
   */
  async notifyBoundUser(text: string): Promise<boolean> {
    const trimmed = (text ?? "").trim();
    if (trimmed.length === 0) return false;
    // 通道没起（start() 未完成 / 已 stop）时不投：此时 adapter 可能已断开，
    // 硬发只会得到一条无意义的失败日志。
    if (this.stopped || !this.ready) return false;
    const openid = this.binderOpenid;
    if (openid.length === 0) {
      this.log("QQ 远程接管提示未发送：没有可用的绑定者私聊");
      return false;
    }
    const outcome = await this.deliverOutcome({ chatType: "private", chatId: openid }, trimmed);
    if (!outcome.ok) {
      this.log(`QQ 远程接管提示未送达：${outcome.error ?? "未知原因"}`);
    }
    return outcome.ok;
  }

  /**
   * 这段正文在短窗内是否已有高度相似的出站（用于拦「同一件事被转述多次」）。
   *
   * 用单调时钟，避免系统时间回拨让窗口判定失真；只比同一任务，跨任务不互相
   * 抑制（两个 QQ 用户各问各的，互不干扰）；规范化后太短的正文不参与，避免
   * 把「好」「嗯」这类语气词误判为重复。
   */
  private isSimilarRecentOutbound(taskId: string, text: string): boolean {
    const normalized = normalizeQqOutboundText(text);
    if (normalized.length < QQ_OUTBOUND_SIMILAR_MIN_CHARS) return false;
    const recent = this.recentOutboundText.get(taskId);
    if (!recent || recent.length === 0) return false;
    const at = this.monotonic();
    for (const entry of recent) {
      if (at - entry.at >= QQ_OUTBOUND_SIMILAR_WINDOW_MS) continue;
      if (qqOutboundSimilarity(entry.text, normalized) >= QQ_OUTBOUND_SIMILAR_THRESHOLD) {
        return true;
      }
    }
    return false;
  }

  /** 记录一次中间正文出站（值按短窗惰性清理，键按容量 LRU 淘汰）。 */
  private recordOutboundText(taskId: string, text: string): void {
    const normalized = normalizeQqOutboundText(text);
    if (normalized.length < QQ_OUTBOUND_SIMILAR_MIN_CHARS) return;
    const at = this.monotonic();
    const list = (this.recentOutboundText.get(taskId) ?? []).filter(
      (entry) => at - entry.at < QQ_OUTBOUND_SIMILAR_WINDOW_MS,
    );
    list.push({ text: normalized, at });
    // delete + set：最近活跃的 taskId 排到末尾，与进度槽位同一淘汰口径。
    this.recentOutboundText.delete(taskId);
    this.recentOutboundText.set(taskId, list);
    while (this.recentOutboundText.size > QQ_MAX_TRACKED_RECENT_OUTBOUND) {
      const oldest = this.recentOutboundText.keys().next();
      if (oldest.done) break;
      this.recentOutboundText.delete(oldest.value);
    }
  }

  /**
   * 主渠道收尾助手：把一段文本作为任务的最终结果落盘、记事件并回传 QQ。
   * `runMainTask`（无派生子会话的直答）与 `completeMainFinalAnswer`（汇报汇总轮）
   * 共用，避免两条路径的状态机/投递纪律漂移。
   */
  private async finalizeMainTask(
    base: QqTask,
    summary: string,
    stopReason: string,
    options: {
      failed?: boolean;
      reason?: string;
      channel?: "main" | "child";
      plan?: QqDeliveryPlan;
      /** 只落盘收尾、不投递 QQ（用于短窗相似去重命中时的最终答复）。 */
      suppressDelivery?: boolean;
    } = {},
  ): Promise<void> {
    const current = this.tasks.get(base.taskId) ?? base;
    if (isTerminalStatus(current.status)) return;
    const qqResult = this.buildResult({ summary, stopReason }, stopReason, current, undefined);
    let status: QqTaskStatus;
    let failure: QqTaskError | undefined;
    // ACP 的停止原因是英式拼写 `cancelled`；本仓库其它路径用 `canceled`。
    const stopKey = normalizedStopReason(stopReason);
    if (stopKey === "canceled" || stopKey === "cancelled") {
      status = "canceled";
      failure = { code: "agent_canceled", message: `执行结束：${stopReason}` };
    } else if (options.failed === true || isFailureStopReason(stopReason)) {
      status = "failed";
      failure = {
        code: "main_turn_failed",
        message: options.reason && options.reason.trim().length > 0
          ? options.reason
          : `执行结束：${stopReason}`,
      };
    } else {
      status = "succeeded";
    }

    const at = this.now();
    const patched: QqTask = {
      ...current,
      result: qqResult,
      failure,
      pending: undefined,
      updatedAt: Math.max(current.updatedAt, at),
    };
    const updated = await this.commitStatus(patched, status, {
      result: qqResult,
      failure,
      pending: undefined,
    });
    await this.appendEvent(
      status === "succeeded" ? "task_succeeded" : "task_finished",
      updated.taskId,
      { status, stopReason, channel: options.channel ?? "main" },
    );
    if (options.suppressDelivery === true) {
      // 最终答复与近期出站正文高度相似（系统通知回合的重复转述）：任务照常
      // 收尾落盘，但不再投递第二条。同样写下 resultDeliveredAt 幂等锚点 ——
      // 否则重启补发会把这条已经「以近似形式送达」的结果再投一遍。
      const handled: QqTask = {
        ...updated,
        resultDeliveredAt: Math.max(updated.updatedAt, this.now()),
        deliveryError: undefined,
      };
      await this.persist(handled);
      await this.appendEvent("task_answer_deduped", updated.taskId, {
        reason: "similar-recent-outbound",
        chars: summary.length,
      });
      return;
    }
    await this.deliverResult(updated, options.plan ? { plan: options.plan } : undefined);
  }

  private async finalize(
    task: QqTask,
    dispatched: QqServiceDispatchResult,
  ): Promise<void> {
    const outcome = this.host.readTaskOutcome(dispatched.superSessionId);
    if (!outcome) {
      await this.failTask(task, "no_outcome", "执行体没有返回任务结果。");
      return;
    }

    // outcome.status 是执行体的权威观测。旧实现只依据 stopReason，而 stopReason
    // 缺省会被填成 end_turn —— 一个 interrupted / error / merged 的子会话会被
    // 静默记成 succeeded（假成功）。这里先把状态别名折算进停止原因与终态。
    const observed = outcome.status;
    let stopReason =
      typeof outcome.stopReason === "string" && outcome.stopReason.length > 0
        ? outcome.stopReason
        : "end_turn";
    if (isSuperFailureStatus(observed)) stopReason = "error";
    else if (isSuperCancelStatus(observed)) stopReason = "canceled";
    const branch = outcome.branch ?? task.correlation.branch;
    const result = this.buildResult(outcome, stopReason, task, branch);

    let status: QqTaskStatus;
    let failure: QqTaskError | undefined;
    if (isSuperCancelStatus(observed)) {
      // 执行体上报 cancelled / aborted / interrupted：如实记为取消（用户主动
      // 中断），不再让缺省的 end_turn 把它伪装成成功。
      status = "canceled";
      failure = { code: "agent_canceled", message: `停止原因：${stopReason}` };
    } else if (isSuperFailureStatus(observed)) {
      status = "failed";
      failure = { code: "agent_failed", message: `执行结束：${stopReason}` };
    } else if (isSuperMergedStatus(observed)) {
      // merged 是「已经合并」这一事实：直接收成功，绝不再调用一次 mergeTask
      // （重复合并既无意义又可能对同一分支产生副作用）。
      status = "succeeded";
    } else if (normalizedStopReason(stopReason) === "canceled") {
      // 仅有停止原因（无 status 字段）时按原口径收尾：取消记 canceled。
      status = "canceled";
      failure = { code: "agent_canceled", message: `停止原因：${stopReason}` };
    } else if (isFailureStopReason(stopReason)) {
      status = "failed";
      failure = { code: "agent_failed", message: `执行结束：${stopReason}` };
    } else if (branch) {
      if (this.config.autoMerge) {
        let merged = false;
        let detail = "";
        try {
          const merge = await this.host.mergeTask(dispatched.superSessionId);
          merged = merge.ok;
          detail = merge.detail;
        } catch (error) {
          detail = errorText(error);
        }
        if (merged) {
          status = "succeeded";
        } else {
          status = "needs_review";
          this.notify(
            this.translate(
              "QQ 任务 {0} 自动合并未完成，分支保留待复核：{1}",
              shortTaskId(task.taskId),
              detail,
            ),
          );
        }
      } else {
        status = "needs_review";
      }
    } else {
      status = "succeeded";
    }

    const current = this.tasks.get(task.taskId) ?? task;
    const at = this.now();
    const patched: QqTask = {
      ...current,
      result,
      failure,
      pending: undefined,
      updatedAt: Math.max(current.updatedAt, at),
      correlation:
        branch && !current.correlation.branch
          ? { ...current.correlation, branch }
          : current.correlation,
    };

    const updated = await this.commitStatus(patched, status, {
      result,
      failure,
      pending: undefined,
    });
    await this.appendEvent(status === "succeeded" ? "task_succeeded" : "task_finished", updated.taskId, {
      status,
      stopReason,
    });
    await this.deliverResult(updated);
  }

  private buildResult(
    outcome: QqServiceTaskOutcome,
    stopReason: string,
    task: QqTask,
    branch: string | undefined,
  ): QqTaskResult {
    const summary = typeof outcome.summary === "string" ? outcome.summary : "";
    const blocks: Block[] = summary
      ? [{ kind: "text", id: `qq-${task.taskId}`, text: summary }]
      : [];
    const changes = Array.isArray(outcome.changes) ? outcome.changes : [];
    const turnChanges: TurnChangeUi[] = changes.map((change) => ({
      toolCallId: `${task.taskId}:${change.path}`,
      title: change.path,
      status: "completed",
      reverted: false,
      partiallyReverted: false,
      key: change.path,
      path: change.path,
      additions: change.additions,
      deletions: change.deletions,
      edits: 1,
      canUndo: false,
    }));
    const usage =
      outcome.usage && typeof outcome.usage === "object"
        ? (outcome.usage as QqTaskUsage)
        : undefined;
    return buildQqTaskResult({ stopReason, blocks, turnChanges, usage, branch });
  }

  private async failTask(task: QqTask, code: string, message: string): Promise<void> {
    const current = this.tasks.get(task.taskId) ?? task;
    if (isTerminalStatus(current.status)) return;
    const at = this.now();
    const patched: QqTask = {
      ...current,
      failure: { code, message },
      pending: undefined,
      updatedAt: Math.max(current.updatedAt, at),
    };
    const updated = await this.commitStatus(patched, "failed", {
      failure: patched.failure,
      pending: undefined,
    });
    await this.appendEvent("task_failed", updated.taskId, { code, message });
    const outcome = await this.deliverTaskTextWithRetry(
      updated,
      `任务 ${taskDisplayTitle(updated)} 失败：${message}`,
    );
    if (outcome.ok) return;
    const reason = outcome.error
      ? `${QQ_RESULT_UNDELIVERED}：${outcome.error}`
      : QQ_RESULT_UNDELIVERED;
    const undelivered: QqTask = {
      ...(this.tasks.get(updated.taskId) ?? updated),
      deliveryError: reason,
    };
    await this.persist(undelivered);
    await this.appendEvent("task_result_undelivered", updated.taskId, {
      error: reason,
      ...(outcome.error ? { platformError: outcome.error } : {}),
    });
    this.log(
      `QQ 任务 ${shortTaskId(updated.taskId)} 的失败通知未能送达 QQ${outcome.error ? `：${outcome.error}` : ""}`,
    );
    this.notify(
      this.translate("QQ 任务 {0} 的失败通知未能送达 QQ", shortTaskId(updated.taskId)),
    );
  }

  // -------------------------------------------------------------------------
  // 审批桥
  // -------------------------------------------------------------------------

  /**
   * agent 发来一次权限请求：生成 4 位一次性码、把任务切到 waiting_approval、
   * 通过 QQ 发出请求，并把 Promise 挂起等待用户操作。
   *
   * 并发请求在这里被拒绝：一个任务同时只允许一个待审批项，否则「验证码属于
   * 哪次请求」会变得无法判定。
   */
  private async requestApproval(
    taskId: string,
    request: SuperPermissionRequest,
  ): Promise<SuperPermissionDecision> {
    const task = this.tasks.get(taskId);
    if (!task || this.stopped) return "deny";

    if (this.pendingApprovals.has(taskId)) {
      await this.deliverTask(
        task,
        `任务 ${taskDisplayTitle(task)} 已有待审批请求，本次请求按拒绝处理。`,
      );
      return "deny";
    }

    let resolveDecision: (decision: SuperPermissionDecision) => void = () => undefined;
    const decision = new Promise<SuperPermissionDecision>((resolve) => {
      resolveDecision = resolve;
    });

    const code = this.generateApprovalCode();
    const at = this.now();
    const timer = setTimeout(() => {
      void this.expireApproval(taskId, code);
    }, QQ_APPROVAL_TIMEOUT_MS);
    timer.unref?.();
    const entry: PendingApproval = {
      code,
      attemptsLeft: QQ_APPROVAL_MAX_ATTEMPTS,
      requesterOpenid: typeof task.source.senderId === "string" ? task.source.senderId.trim() : "",
      resolve: resolveDecision,
      timer,
    };

    // 临界区必须完全同步：has 检查与 set 占位之间不能有 await。旧实现把 set
    // 放在两次 await commitStatus 之后，并发的 A/B 都能通过检查，B 覆盖 A，
    // A 的 decision Promise 永远挂着、timer 成为孤儿。
    this.pendingApprovals.set(taskId, entry);

    try {
      const toolLabel = request.toolName ?? request.summary ?? "工具调用";
      const pending = {
        kind: "approval" as const,
        text: `审批 ${toolLabel}（验证码 ${code}）`,
        at,
      };
      const waiting = await this.commitStatus(task, "waiting_approval", {
        pending,
        updatedAt: Math.max(task.updatedAt, at),
      });
      if (isTerminalStatus(waiting.status)) {
        this.settleApproval(taskId, entry, "deny");
        return decision;
      }

      const detail = request.summary ? `：${request.summary}` : "";
      await this.deliverTaskNotice(
        waiting,
        [
          `任务 ${taskDisplayTitle(waiting)} 请求审批${detail}`,
          `回复 /qq approve ${shortTaskId(taskId)} ${code} 批准，`,
          `/qq deny ${shortTaskId(taskId)} 拒绝（${QQ_APPROVAL_TIMEOUT_MINUTES} 分钟内有效）。`,
        ].join("\n"),
        `approval:${taskId}:${code}`,
      );
      return decision;
    } catch (error) {
      // 投递/写盘失败也要让 agent 的等待 Promise 正确收在 deny，绝不悬挂。
      this.log(`QQ 任务 ${taskId} 审批请求处理失败：${errorText(error)}`);
      this.settleApproval(taskId, entry, "deny");
      return decision;
    }
  }

  /** 摘掉审批槽位、停表，并**总是**把原 Promise 收在给定决策上（含被覆盖的旧 entry）。 */
  private settleApproval(
    taskId: string,
    entry: PendingApproval,
    decision: SuperPermissionDecision,
  ): void {
    if (this.pendingApprovals.get(taskId) === entry) this.pendingApprovals.delete(taskId);
    clearTimeout(entry.timer);
    entry.resolve(decision);
  }

  /** 应答者是否是发起者本人 / 管理员；面板本地动作（无 actor）视为可信操作者。 */
  private isApprovalActor(actor: string | undefined, entry: PendingApproval): boolean {
    const id = typeof actor === "string" ? actor.trim() : "";
    if (!id) return true; // 面板 IPC 的本地操作：不是 QQ 群里的陌生人
    return (
      (entry.requesterOpenid.length > 0 && id === entry.requesterOpenid) ||
      this.adminOpenids.has(id) ||
      // 绑定者分支必须来自显式凭据：白名单首项退化值不能替他人审批任务。
      (this.binderIdentityKnown && this.binderOpenid.length > 0 && id === this.binderOpenid)
    );
  }

  private generateApprovalCode(): string {
    // 密码学随机：Math.random 可被预测，4 位码只给 3 次尝试也挡不住有准备的
    // 冒领；randomInt 是 CSPRNG，且不引入新依赖（node:crypto 内置）。
    return String(randomInt(0, 10_000)).padStart(4, "0");
  }

  private async expireApproval(taskId: string, code: string): Promise<void> {
    const entry = this.pendingApprovals.get(taskId);
    if (!entry || entry.code !== code) return;
    this.settleApproval(taskId, entry, "deny");

    const task = this.tasks.get(taskId);
    if (!task) return;
    const at = this.now();
    const cleared: QqTask = {
      ...task,
      pending: undefined,
      updatedAt: Math.max(task.updatedAt, at),
    };
    const updated = await this.commitStatus(cleared, "running", { pending: undefined });
    await this.deliverTaskNotice(
      updated,
      `任务 ${taskDisplayTitle(updated)} 审批超时（${QQ_APPROVAL_TIMEOUT_MINUTES} 分钟），已按拒绝处理。`,
      `approval-result:${taskId}:${code}:timeout`,
    );
  }

  private releaseApproval(entry: PendingApproval): void {
    clearTimeout(entry.timer);
  }

  // -------------------------------------------------------------------------
  // 远程提问提醒转发
  // -------------------------------------------------------------------------

  /**
   * 远程派发的子会话产生 agent 提问时，把提醒转发给发起任务的 QQ 用户。
   *
   * 只有「确实由 QQ 派发、仍非终态、正在执行」的任务才会转发 —— 本地子会话
   * 找不到对应的 `correlation.superSessionId`，在这里就被忽略，因此本地任务
   * 完全不受影响（不会多出一条 QQ 消息）。
   *
   * 转发后任务切到 `waiting_answer`，等 `/qq answer <id> <回答>` 把答案经宿主
   * 端口送回 agent；逾期按未回答继续，与子会话自身的超时纪律一致。
   */
  async forwardTaskQuestion(input: QqRemoteQuestionInput): Promise<void> {
    if (typeof input.superSessionId !== "string" || input.superSessionId.length === 0) return;
    const superSessionId = input.superSessionId;
    await this.forwardQuestionToTask(
      () =>
        [...this.tasks.values()].find(
          (candidate) =>
            candidate.correlation.superSessionId === superSessionId &&
            candidate.channel !== "main" &&
            !isTerminalStatus(candidate.status),
        ),
      input.questions,
      "child",
    );
  }

  /**
   * 主会话渠道任务产生 agent 提问时，把提醒转发给发起任务的 QQ 用户。
   *
   * 与 child 渠道共用同一套 `waiting_answer` 状态机 / `pendingAnswers` 槽位 /
   * `/qq answer` 应答与超时纪律，只是寻址方式不同：main 任务没有子会话 id，
   * 按 `taskId` 精确定位。回答经 `answerMainQuestion` 端口回灌主会话提问卡；
   * 非 main 渠道 / 已终态 / 没有该任务时安静返回（本地回合不会被转发）。
   */
  async forwardMainTaskQuestion(input: {
    taskId: string;
    questions: readonly QqRemoteQuestion[];
  }): Promise<void> {
    const taskId = typeof input.taskId === "string" ? input.taskId.trim() : "";
    if (taskId.length === 0) return;
    await this.forwardQuestionToTask(
      () => {
        const candidate = this.tasks.get(taskId);
        return candidate && candidate.channel === "main" && !isTerminalStatus(candidate.status)
          ? candidate
          : undefined;
      },
      input.questions,
      "main",
    );
  }

  /**
   * main 渠道任务派生出的子会话产生 agent 提问时，把提醒转发给发起任务的 QQ 用户。
   *
   * 与 {@link forwardTaskQuestion} 的区别只在寻址：main 渠道任务注入的是主会话，
   * 没有 `correlation.superSessionId`，所以按该字段寻址永远匹配不到；这里按主
   * 任务 `taskId` 定位（与 forwardMainTaskQuestion 同口径），但答案经 child 端口
   * 回灌到**真正提问的那一个子会话**（`answerRemoteQuestion(superSessionId)` →
   * `SuperAgentManager.respond`），而不是主会话的提问卡 —— 提问卡在子会话看板
   * 上，回灌到主会话会 resolve 不到任何东西。
   *
   * 服务侧仍要求任务为 main 渠道且非终态；本地回合 / 未知任务安静忽略。
   */
  async forwardMainTaskChildQuestion(input: {
    taskId: string;
    superSessionId: string;
    questions: readonly QqRemoteQuestion[];
  }): Promise<void> {
    const taskId = typeof input.taskId === "string" ? input.taskId.trim() : "";
    const superSessionId =
      typeof input.superSessionId === "string" ? input.superSessionId.trim() : "";
    if (taskId.length === 0 || superSessionId.length === 0) return;
    await this.forwardQuestionToTask(
      () => {
        const candidate = this.tasks.get(taskId);
        return candidate && candidate.channel === "main" && !isTerminalStatus(candidate.status)
          ? candidate
          : undefined;
      },
      input.questions,
      "child",
      superSessionId,
    );
  }

  /** 转发提问的共用实现：规范化 → 定位任务 → 同步挂槽 → 切 waiting_answer → 投递。 */
  private async forwardQuestionToTask(
    findTask: () => QqTask | undefined,
    rawQuestions: readonly QqRemoteQuestion[],
    channel: "child" | "main",
    answerSuperSessionId?: string,
  ): Promise<void> {
    if (this.stopped || !this.config.enabled) return;

    const questions = (rawQuestions ?? [])
      .filter(
        (question): question is QqRemoteQuestion =>
          Boolean(question) && typeof question.header === "string" && question.header.length > 0,
      )
      .map((question) => ({
        header: question.header,
        question: typeof question.question === "string" ? question.question : question.header,
        ...(question.options ? { options: question.options } : {}),
        multiSelect: question.multiSelect === true,
      }));
    if (questions.length === 0) return;

    const task = findTask();
    if (!task) return;
    if (this.pendingAnswers.has(task.taskId)) return; // 同一问题只转发一次
    if (
      task.status !== "running" &&
      task.status !== "dispatched" &&
      task.status !== "injected"
    ) {
      return;
    }

    const taskId = task.taskId;
    const at = this.now();
    const firstQuestion = questions[0]!.question;
    const pending = {
      kind: "answer" as const,
      text: firstQuestion.length > 200 ? `${firstQuestion.slice(0, 199)}…` : firstQuestion,
      at,
    };

    // 同步占位：has() 检查与 set() 之间不能有 await。否则同一 taskId 的两条
    // 并发提问会双双通过检查、后者覆盖前者的槽位——先到的那份答案就会按
    // 被覆盖的 questions 组装，灌给另一个问题。挂槽先于落盘还堵上了
    // 「答案先于等待注册到达」的窗口：落盘期间用户作答能命中同一个槽位。
    const timer = setTimeout(() => {
      void this.expireQuestion(taskId);
    }, this.questionTimeoutMs);
    timer.unref?.();
    const slot: PendingAnswer = {
      taskId,
      superSessionId: answerSuperSessionId ?? task.correlation.superSessionId ?? "",
      channel,
      questions,
      timer,
    };
    this.pendingAnswers.set(taskId, slot);

    const releaseSlot = (): void => {
      clearTimeout(timer);
      // 只回滚自己登记的槽位：并发回答 / 超时可能已摘槽甚至重建，误删会打断
      // 新一轮等待。
      if (this.pendingAnswers.get(taskId) === slot) this.pendingAnswers.delete(taskId);
    };

    let waiting: QqTask;
    try {
      waiting = await this.commitStatus(task, "waiting_answer", {
        pending,
        updatedAt: Math.max(task.updatedAt, at),
      });
    } catch (error) {
      releaseSlot();
      // persist() 先把 waiting_answer 同步写进内存再 await 落盘：保存抛错时
      // 状态已变、槽位已撤，任务会永久卡住。这里把内存快照恢复到运行态
      // （不再落盘——store 正故障，下次重启会从上一份成功快照恢复）。
      const current = this.tasks.get(taskId);
      if (current?.status === "waiting_answer") {
        this.tasks.set(taskId, {
          ...current,
          status: "running",
          pending: undefined,
          updatedAt: Math.max(current.updatedAt, this.now()),
        });
      }
      throw error;
    }
    if (isTerminalStatus(waiting.status)) {
      releaseSlot();
      return;
    }
    if (this.pendingAnswers.get(taskId) !== slot) {
      // 落盘窗口内答案已先到（或超时 / 本机作答已摘槽）：若期间已有新的
      // 等待登记接管，状态归新槽位管，本次迟到写入绝不能插手；只有槽位已
      // 被消费且无人接管时，才把迟到的 waiting_answer 恢复为运行态。
      if (
        !this.pendingAnswers.has(taskId) &&
        this.tasks.get(taskId)?.status === "waiting_answer"
      ) {
        void this.clearPendingAndResume(taskId, waiting).catch((error) => {
          this.log(`QQ 提问迟到回滚失败：${errorText(error)}`);
        });
      }
      return;
    }

    await this.deliverTaskNotice(
      waiting,
      formatQqQuestionNotice(shortTaskId(taskId), questions, this.questionTimeoutMs, taskDisplayTitle(waiting)),
      `answer-request:${taskId}:${++this.deliverySeqCounter}`,
    );
  }

  /**
   * 把答案送回 agent。端口缺失或抛错一律按「未送达」处理，绝不让回灌异常打断
   * 任务状态收尾 —— 否则槽位已摘、状态却停在 waiting_answer，agent 只能干等超时。
   */
  private feedAnswerBack(
    entry: Pick<PendingAnswer, "superSessionId" | "channel" | "taskId">,
    answers: Record<string, string | string[]>,
  ): boolean {
    try {
      return entry.channel === "main"
        ? this.host.answerMainQuestion?.(entry.taskId, answers) ?? false
        : this.host.answerRemoteQuestion?.(entry.superSessionId, answers) ?? false;
    } catch (error) {
      this.log(`QQ 提问回答回灌失败：${errorText(error)}`);
      return false;
    }
  }

  /**
   * 本机提问卡先被回答时，撤销 QQ 侧那条等待槽位（不回灌——本机路径已 resolve
   * 了 agent 的提问，再回灌就是双重应答）。任务状态恢复到 running，QQ 用户若
   * 再来 `/qq answer` 会如实收到「当前没有等待回答的问题」。
   */
  clearQuestionWait(taskId: string): void {
    const entry = this.pendingAnswers.get(taskId);
    if (!entry) return;
    this.pendingAnswers.delete(taskId);
    clearTimeout(entry.timer);
    const current = this.tasks.get(taskId);
    if (current && !isTerminalStatus(current.status)) {
      void this.clearPendingAndResume(taskId, current);
    }
  }

  /** 提问应答窗口耗尽：按未回答继续，清空 QQ 侧等待状态并如实回执。 */
  private async expireQuestion(taskId: string): Promise<void> {
    const entry = this.pendingAnswers.get(taskId);
    if (!entry) return;
    this.pendingAnswers.delete(taskId);
    clearTimeout(entry.timer);
    // 子会话 / 主会话可能已先一步超时（respond 返回 false），重复送空答案是幂等的。
    this.feedAnswerBack(entry, {});

    const task = this.tasks.get(taskId);
    if (!task || isTerminalStatus(task.status)) return;
    const updated = await this.clearPendingAndResume(taskId, task);
    await this.deliverTaskNotice(
      updated,
      `任务 ${taskDisplayTitle(updated)} 的提问已超时（${Math.max(1, Math.round(this.questionTimeoutMs / 60_000))} 分钟），已按未回答继续。`,
      `answer-result:${taskId}:timeout:${++this.deliverySeqCounter}`,
    );
  }

  // -------------------------------------------------------------------------
  // 任务操作（IPC / 命令共用）
  // -------------------------------------------------------------------------

  async handleTaskAction(
    taskId: string,
    action: QqTaskAction,
    text?: string,
    options?: { force?: boolean; actorOpenid?: string },
  ): Promise<void> {
    const resolved = this.resolveTaskRef(taskId);
    if (resolved.kind === "ambiguous") {
      this.notify(
        this.translate(
          "QQ 任务操作失败：编号 {0} 命中 {1} 个任务（{2}）",
          taskId,
          resolved.matches.length,
          resolved.matches.map((task) => shortTaskId(task.taskId)).join("、"),
        ),
      );
      return;
    }
    if (resolved.kind === "not_found") {
      this.notify(this.translate("QQ 任务操作失败：未找到任务 {0}", taskId));
      return;
    }

    const task = resolved.task;
    switch (action) {
      case "approve":
        await this.approveTask(task, text, options?.actorOpenid);
        return;
      case "deny":
        await this.denyTask(task, options?.actorOpenid);
        return;
      case "answer":
        await this.answerTask(task, text);
        return;
      case "stop":
        await this.stopTask(task);
        return;
      case "merge":
        await this.mergeTask(task);
        return;
      case "discard":
        await this.discardTask(task, options?.force === true);
        return;
      case "refresh":
        await this.refreshTask(task);
        return;
    }
  }

  private async approveTask(
    task: QqTask,
    code: string | undefined,
    actorOpenid?: string,
  ): Promise<void> {
    const entry = this.pendingApprovals.get(task.taskId);
    if (!entry) {
      await this.deliverTask(task, `任务 ${taskDisplayTitle(task)} 当前没有等待审批的请求。`);
      return;
    }
    // 验证码 + 身份双校验：群里围观者看到验证码也不能替发起者批准。
    if (!this.isApprovalActor(actorOpenid, entry)) {
      await this.deliverTask(
        task,
        `任务 ${taskDisplayTitle(task)} 的审批只能由发起者或管理员处理。`,
      );
      return;
    }
    if (!code) {
      await this.deliverTask(
        task,
        `请提供 4 位验证码：/qq approve ${shortTaskId(task.taskId)} <验证码>`,
      );
      return;
    }
    if (code === entry.code) {
      this.settleApproval(task.taskId, entry, "allow_once");
      const updated = await this.clearPendingAndResume(task.taskId, task);
      await this.deliverTaskNotice(
        updated,
        `任务 ${taskDisplayTitle(updated)} 已批准。`,
        `approval-result:${task.taskId}:${entry.code}:approved`,
      );
      return;
    }

    entry.attemptsLeft -= 1;
    if (entry.attemptsLeft > 0) {
      await this.deliverTask(
        task,
        `验证码错误，还可再试 ${entry.attemptsLeft} 次。`,
      );
      return;
    }
    this.settleApproval(task.taskId, entry, "deny");
    const updated = await this.clearPendingAndResume(task.taskId, task);
    await this.deliverTaskNotice(
      updated,
      `验证码错误次数过多，任务 ${taskDisplayTitle(updated)} 已按拒绝处理。`,
      `approval-result:${task.taskId}:${entry.code}:denied`,
    );
  }

  private async denyTask(task: QqTask, actorOpenid?: string): Promise<void> {
    const entry = this.pendingApprovals.get(task.taskId);
    if (!entry) {
      await this.deliverTask(task, `任务 ${taskDisplayTitle(task)} 当前没有等待审批的请求。`);
      return;
    }
    if (!this.isApprovalActor(actorOpenid, entry)) {
      await this.deliverTask(
        task,
        `任务 ${taskDisplayTitle(task)} 的审批只能由发起者或管理员处理。`,
      );
      return;
    }
    this.settleApproval(task.taskId, entry, "deny");
    const updated = await this.clearPendingAndResume(task.taskId, task);
    await this.deliverTaskNotice(
      updated,
      `任务 ${taskDisplayTitle(updated)} 已拒绝。`,
      `approval-result:${task.taskId}:${entry.code}:denied`,
    );
  }

  private async answerTask(task: QqTask, text: string | undefined): Promise<void> {
    const pending = this.pendingAnswers.get(task.taskId);
    if (!pending) {
      await this.deliverTask(
        task,
        `任务 ${taskDisplayTitle(task)} 当前没有等待回答的问题。`,
      );
      return;
    }
    const answer = typeof text === "string" ? text.trim() : "";
    if (!answer) {
      await this.deliverTask(
        task,
        `请提供回答：/qq answer ${shortTaskId(task.taskId)} <回答>`,
      );
      return;
    }

    // 先摘掉槽位并停表：第二次 answer 不能重复回灌同一个问题。
    this.pendingAnswers.delete(task.taskId);
    clearTimeout(pending.timer);
    const answers: Record<string, string | string[]> = {};
    for (const question of pending.questions) {
      answers[question.header] = question.multiSelect ? [answer] : answer;
    }
    const delivered = this.feedAnswerBack(pending, answers);
    const updated = await this.clearPendingAndResume(task.taskId, task);
    await this.deliverTaskNotice(
      updated,
      delivered
        ? `任务 ${taskDisplayTitle(updated)} 的回答已提交给 agent。`
        : `任务 ${taskDisplayTitle(updated)} 的提问已结束，但回答未能送达 agent（提问可能已超时）。`,
      `answer-result:${task.taskId}:${++this.deliverySeqCounter}`,
    );
  }

  private async clearPendingAndResume(taskId: string, fallback: QqTask): Promise<QqTask> {
    const current = this.tasks.get(taskId) ?? fallback;
    const at = this.now();
    const cleared: QqTask = {
      ...current,
      pending: undefined,
      updatedAt: Math.max(current.updatedAt, at),
    };
    return this.commitStatus(cleared, "running", { pending: undefined });
  }

  private async stopTask(task: QqTask): Promise<void> {
    const current = this.tasks.get(task.taskId) ?? task;
    if (isTerminalStatus(current.status)) {
      await this.deliverTask(
        current,
        `任务 ${taskDisplayTitle(current)} 已结束（${qqTaskStatusLabel(current.status)}）。`,
      );
      return;
    }

    const pending = this.pendingApprovals.get(current.taskId);
    if (pending) {
      this.pendingApprovals.delete(current.taskId);
      this.releaseApproval(pending);
      pending.resolve("deny");
    }

    const queuedAt = this.queue.indexOf(current.taskId);
    // 主会话渠道的任务可能已被取出、正「等空闲」，状态仍是 queued —— 对用户
    // 来说那同样是排队项，取消文案要说「已取消排队」而不是「已请求停止」。
    const wasQueued = queuedAt >= 0 || current.status === "queued";
    if (queuedAt >= 0) this.queue.splice(queuedAt, 1);

    const superSessionId = current.correlation.superSessionId;
    const failures: string[] = [];
    if (superSessionId) {
      try {
        await this.host.cancelTask(superSessionId);
      } catch (error) {
        const detail = errorText(error);
        failures.push(`超流体取消失败：${detail}`);
        this.log(`QQ 任务 ${current.taskId} 取消失败：${detail}`);
      }
    }

    // 主会话渠道：任务可能正「等空闲」或正跑在唯一那条注入线上。宿主要
    // 立刻放弃等待 / 打断那一轮；否则用户以为停了，QQ 却还会收到结果。
    if (this.taskChannel(current) === "main") {
      try {
        await this.host.cancelMainInjection?.(current.taskId);
      } catch (error) {
        const detail = errorText(error);
        failures.push(`主会话注入取消失败：${detail}`);
        this.log(`QQ 任务 ${current.taskId} 主会话注入取消失败：${detail}`);
      }
    }

    if (failures.length > 0) {
      // 取消失败不能写成 canceled：执行体可能还在跑（甚至会完成并自动合并），
      // 谎称「已取消」会让用户失去唯一的干预窗口。保持原状态，把失败原因写
      // 在任务上（看板可见）并如实回包。
      const message = `${failures.join("；")}（任务可能仍在运行，请重试 /qq stop）`;
      const at = this.now();
      const failed: QqTask = {
        ...current,
        failure: { code: "cancel_failed", message },
        pending: undefined,
        updatedAt: Math.max(current.updatedAt, at),
      };
      await this.persist(failed);
      await this.appendEvent("task_cancel_failed", failed.taskId, {
        reason: failures.join("; "),
      });
      await this.deliverTask(
        failed,
        `任务 ${taskDisplayTitle(failed)} 取消失败（${failures.join("；")}）。` +
          "任务可能仍在运行，请重试 /qq stop。",
      );
      return;
    }

    const at = this.now();
    const patched: QqTask = {
      ...current,
      pending: undefined,
      updatedAt: Math.max(current.updatedAt, at),
    };
    const updated = await this.commitStatus(patched, "canceled", { pending: undefined });
    await this.appendEvent("task_canceled", updated.taskId);
    await this.deliverTask(
      updated,
      wasQueued
        ? `已取消排队中的任务 ${taskDisplayTitle(updated)}。`
        : `已请求停止任务 ${taskDisplayTitle(updated)}。`,
    );
  }

  private async mergeTask(task: QqTask): Promise<void> {
    const current = this.tasks.get(task.taskId) ?? task;
    const superSessionId = current.correlation.superSessionId;
    if (!superSessionId) {
      await this.deliverTask(
        current,
        `任务 ${taskDisplayTitle(current)} 没有可合并的分支。`,
      );
      return;
    }
    let result: { ok: boolean; detail: string };
    try {
      result = await this.host.mergeTask(superSessionId);
    } catch (error) {
      result = { ok: false, detail: errorText(error) };
    }
    if (result.ok) {
      await this.deliverTask(
        current,
        `任务 ${taskDisplayTitle(current)} 已合并：${result.detail}`,
      );
      return;
    }
    await this.deliverTask(
      current,
      `任务 ${taskDisplayTitle(current)} 合并失败：${result.detail}`,
    );
  }

  /**
   * 丢弃任务的工作目录 / 分支。
   *
   * 三条硬纪律：
   *  1. **每一次处置都要落进任务记录**：成功写 `status = "discarded"` +
   *     `discard` 留痕，被拒/失败写 `failure`。旧实现成功后一个字段都不改
   *     （终态任务连 `commitStatus` 都被终态粘性挡住），QQ 收到「已丢弃」
   *     而看板卡片一动不动 —— 这就是用户实测的 BUG。
   *  2. 丢弃是独立终态，不复用 `canceled`：取消是「停止执行」，丢弃是
   *     「产物（worktree / 分支）被处置」，看板据此收起合并/丢弃按钮。
   *  3. 刷新走与其它状态变更同一条通道（`persist` → `onChanged` →
   *     `refreshQqTaskProjection`），不另开私有推送。
   */
  private async discardTask(task: QqTask, force: boolean = false): Promise<void> {
    const current = this.tasks.get(task.taskId) ?? task;
    // 展示位用可读标题；命令参数位（/qq discard <短id> --force）必须用短 id。
    const label = taskDisplayTitle(current);
    const shortId = shortTaskId(current.taskId);
    // 幂等：已经丢弃过的任务再丢一次只回一句实话，不重写记录 —— 否则
    // 「子会话已不在」会被记成一条新的「丢弃失败」，把「已丢弃」盖脏。
    if (current.status === "discarded") {
      await this.deliverTask(current, `任务 ${label} 已经丢弃过了（工作目录已处置）。`);
      return;
    }
    const superSessionId = current.correlation.superSessionId;
    if (!superSessionId) {
      await this.recordDiscardFailure(
        current,
        "discard_refused",
        `任务 ${label} 没有可丢弃的工作分支。`,
      );
      return;
    }

    // 非终态任务可能仍在执行：删 worktree 会连未提交改动一起抹掉，且无法恢复。
    // 默认拒绝，要求先 /qq stop；显式 --force 才继续，并在回包里写明代价。
    const running = !isTerminalStatus(current.status);
    if (running && !force) {
      await this.recordDiscardFailure(
        current,
        "discard_refused",
        `任务 ${label} 尚未结束（${qqTaskStatusLabel(current.status)}），` +
          "不能直接丢弃。请先 /qq stop 停止它；如确需强制丢弃，请用 " +
          `/qq discard ${shortId} --force（未提交的改动会丢失）。`,
      );
      return;
    }

    let outcome: QqDiscardResult | undefined;
    try {
      outcome = await this.host.discardTask(superSessionId);
    } catch (error) {
      await this.recordDiscardFailure(
        current,
        "discard_failed",
        `任务 ${label} 丢弃失败：${errorText(error)}`,
      );
      return;
    }
    // 严格判定：host 没给出 ok:true（undefined / {} / 缺字段）就不是确认的
    // 成功。旧实现把 `?? {}` 后的空对象当成成功，明明什么都没删也回「已丢弃」。
    if (!outcome || outcome.ok !== true) {
      await this.recordDiscardFailure(
        current,
        "discard_failed",
        `任务 ${label} 丢弃失败：${outcome?.reason ?? "宿主未确认丢弃结果（可能不存在或已被清理）"}`,
      );
      return;
    }

    const branch = current.correlation.branch ?? current.result?.branch;
    const kept = outcome.branchKept === true;
    // 「已丢弃」不等于「全都没了」：git 在分支还带未合并提交时会保下分支
    // （只删工作目录）。记录与回包都必须说清楚，否则用户以为提交也没了。
    const detail = kept
      ? `工作目录已删除；分支${branch ? ` ${branch}` : ""}因未合并提交被保留${
          outcome.reason ? `（${outcome.reason}）` : ""
        }，提交仍可用 git 找回。`
      : running && force
        ? "已强制丢弃（未提交的改动已随之丢失）。"
        : "工作分支已丢弃。";
    const at = this.now();
    const latest = this.tasks.get(current.taskId) ?? current;
    const discarded: QqTask = {
      ...latest,
      // 终态任务也能被丢弃（见 shared/qq-task.ts 的 TRANSITIONS 说明）：这里是
      // **用户显式处置**，直接构造新记录，不受 transitionQqTask 的终态粘性约束。
      status: "discarded",
      pending: undefined,
      // 丢弃成功即清掉旧的失败痕迹（例如早先的 cancel_failed），否则看板会
      // 把「已丢弃」和一条陈旧的「取消失败」并排显示。
      failure: undefined,
      discard: { at, message: detail, ...(kept ? { branchKept: true } : {}) },
      updatedAt: Math.max(latest.updatedAt, at),
    };
    await this.persist(discarded);
    await this.appendEvent("task_discarded", current.taskId, {
      forced: running && force,
      branchKept: kept,
    });
    await this.deliverTask(
      discarded,
      kept
        ? `任务 ${label} 的${detail}`
        : running && force
          ? `任务 ${label} 已被强制丢弃（未提交的改动已随之丢失）。`
          : `任务 ${label} 的工作分支已丢弃。`,
    );
  }

  /**
   * 把一次「丢不掉」如实写进任务记录（看板可见）再回包 QQ。
   *
   * 只发 QQ 是这个 BUG 的另一半：在看板上点「丢弃」的人根本看不到那条消息，
   * 卡片也不动 —— 用户无从判断是没生效还是被拒。失败原因进 `failure`
   * （code 区分「拒绝」与「执行失败」），投影刷新走 persist → onChanged
   * 那条公共通道（不另开私有推送）。
   */
  private async recordDiscardFailure(
    task: QqTask,
    code: "discard_refused" | "discard_failed",
    message: string,
  ): Promise<void> {
    const latest = this.tasks.get(task.taskId) ?? task;
    const at = this.now();
    await this.persist({
      ...latest,
      failure: { code, message },
      updatedAt: Math.max(latest.updatedAt, at),
    });
    await this.appendEvent(
      code === "discard_refused" ? "task_discard_refused" : "task_discard_failed",
      task.taskId,
      { reason: message },
    );
    await this.deliverTask(latest, message);
  }

  private async refreshTask(task: QqTask): Promise<void> {
    const current = this.tasks.get(task.taskId) ?? task;
    if (this.taskChannel(current) === "main") {
      // 主会话渠道没有子会话可读：按任务自己的真实状态回一条摘要。排队中 /
      // 已注入待回复时明确说还要等，绝不把「没结果」说成「已完成」。
      // 走与进度消息同一套节流/去重通道：连点刷新不能把被动回复配额烧光。
      const profile = qqDetailProfile(this.config.resultDetail);
      await this.deliverProgressLike(
        current,
        formatQqTaskSummary(current, profile.detail),
        "main-summary",
      );
      return;
    }
    const superSessionId = current.correlation.superSessionId;
    if (!superSessionId) {
      await this.deliverProgressLike(
        current,
        `任务 ${taskDisplayTitle(current)} 尚未派发，没有结果可刷新。`,
        "undispatched",
      );
      return;
    }
    const outcome = this.host.readTaskOutcome(superSessionId);
    if (!outcome) {
      await this.deliverProgressLike(
        current,
        `任务 ${taskDisplayTitle(current)} 暂时读取不到结果。`,
        "unreadable",
      );
      return;
    }

    if (!isTerminalStatus(current.status)) {
      // 非终态：只回进度快照，**不写 result、不写 resultDeliveredAt**。
      //
      // 为什么要拦：运行中任务的子会话还没有摘要，readTaskOutcome 会用占位
      // 文案凑数、stopReason 缺省成 end_turn —— 旧实现把这份「中间结果」
      // buildResult 后落盘并写上幂等锚点，之后 finalize 的 deliverResult 看
      // 到锚点已存在直接早返回，真正的终态结果永远送不到用户手上；且中间
      // result（含伪造的 end_turn）还会污染看板。进度文本走普通投递通道，
      // 不碰任何锚点字段。
      const statusNote =
        typeof outcome.status === "string" && outcome.status.length > 0
          ? `（执行体状态：${outcome.status}）`
          : "";
      // 节流 / 指纹去重 / 失败重试的纪律统一在 deliverProgressLike（字段
      // progressFingerprints 的注释）：指纹是**最终文本**的稳定签名 ——
      // 正文不变 ⇔ 指纹不变，状态迁移但文本相同的情形也不会重发。
      await this.deliverProgressLike(
        current,
        `任务 ${taskDisplayTitle(current)} 尚未结束${statusNote}，结束后结果会自动送达；如需查询可回复 /qq status ${current.taskId}。`,
        "progress",
      );
      return;
    }

    const stopReason =
      typeof outcome.stopReason === "string" && outcome.stopReason.length > 0
        ? outcome.stopReason
        : "end_turn";
    const branch = outcome.branch ?? current.correlation.branch;
    const result = this.buildResult(outcome, stopReason, current, branch);
    // result 深等价（同一终态重复刷新）时复用现有对象：不写盘、不推进
    // updatedAt —— 摘要文本（含耗时行）逐字节稳定，deliverResult 的部分送达
    // 锚点指纹才不会因一次刷新就失配而整份重发。
    const unchanged =
      current.result !== undefined && signature(current.result) === signature(result);
    const patched: QqTask = unchanged
      ? current
      : { ...current, result, updatedAt: Math.max(current.updatedAt, this.now()) };
    await this.persist(patched);
    await this.deliverResult(patched);
  }

  /**
   * 进度 / 刷新类回包的统一投递通道：节流 + 指纹去重 + 失败可观测 + 补发。
   *
   * 四类调用方（运行中进度、main 渠道摘要、未派发提示、读不到结果提示）
   * 共用同一套纪律 —— 刷新按钮连点不能把被动回复配额烧光：
   *  ① 最小间隔节流：窗口内的重复刷新不投递，只给本地一次性回执；
   *  ② 指纹永久去重：指纹是**最终文本**的稳定签名（正文不变 ⇔ 指纹不变）。
   *     adapter 的 dedupeKey TTL 只有 10 分钟，过期后同 key 会被平台当成
   *     新消息，所以同文本必须由这里挡住；
   *  ③ 指纹只在**投递成功后**记账：失败不记账（下次刷新立即重试，绝不
   *     永久静默），并且失败有日志 + 归档事件，不吞掉。
   *  ④ **补发**：窗口内被压掉的那条**新**正文记进「每槽位最后一条」的短期
   *     缓存（{@link progressPendingTexts}），下一个窗口产生新指纹时与它
   *     合并后一起发出 —— 此前中间正文被静默压掉，QQ 侧再没有补发机会
   *     （同一批子会话快速完成时，进度全被压成第一条）。
   *
   * `branch` 是节流 / 去重的槽位名（progress / main-summary / undispatched /
   * unreadable / main-turn-text），同一任务的不同分支互不挤占。dedupeKey 由
   * 分支名 + 文本指纹构成，同一次逻辑消息的全部重试共用（adapter 复用同一个
   * msg_seq，重试不刷重复消息）。
   */
  private async deliverProgressLike(
    task: QqTask,
    text: string,
    branch: string,
    options?: { chunked?: boolean },
  ): Promise<void> {
    const slot = `${task.taskId}:${branch}`;
    const fingerprint = fingerprintText(text);
    // 节流窗口走单调时钟：避免系统时间回拨把「刚发过」读成「很久没发」
    // 而连发，或反之永久压住。
    const at = this.monotonic();
    const previous = this.progressRefreshes.get(slot);
    const withinInterval =
      previous !== undefined && at - previous < QQ_PROGRESS_REFRESH_MIN_INTERVAL_MS;
    // 「这条正文送达过吗」：不只看最后一条指纹 —— 补发一次可能同时送达两条
    // 正文，两条都得记住，否则先送达的那条会被当成新的再发一遍。
    const alreadyDelivered = this.hasDeliveredFingerprint(slot, fingerprint);

    // 不投递的两条路径都给本地一次性回执（用户点刷新不能毫无反馈）：
    //  ① 指纹未变：永不重发（dedupeKey TTL 过期后平台会重投同一条）；
    //  ② 指纹变了但在最小间隔内：本次压住，等下个窗口（被动回复配额保护）。
    if (alreadyDelivered || withinInterval) {
      if (!alreadyDelivered) {
        // 被最小间隔压住的**新**正文：记进待补发缓存（每槽位只留最后一条）。
        // 不立即投递 —— 节流纪律不变（不刷屏）；下一个窗口有新材料时一起发。
        this.trackProgressSlot(this.progressPendingTexts, slot, text);
      }
      this.notifyProgressThrottled(slot, task.taskId, at, alreadyDelivered);
      this.log(
        `QQ 任务 ${task.taskId}：${branch} 消息未投递（${
          alreadyDelivered ? "指纹未变" : "最小间隔内"
        }，指纹 ${fingerprint}${alreadyDelivered ? "" : "，已记为待补发"}）`,
      );
      return;
    }

    // 先记尝试时刻：投递窗口（重试退避可达数十秒）内的并发刷新不再重复发送。
    this.trackProgressSlot(this.progressRefreshes, slot, at);

    // 补发：上一个窗口被压掉的那条正文与本次正文合并成一条消息发出。
    // - 两条独立正文 → 合并成一条（一次窗口一条消息，不额外消耗配额）；
    // - 本次正文已包含被压掉的那条（累积式正文）→ 只发本次（不重复内容）；
    // - 两条是同一段 → 只发一次。
    const pending = this.progressPendingTexts.get(slot);
    const pendingFingerprint = pending === undefined ? undefined : fingerprintText(pending);
    let payload = text;
    if (pending !== undefined && pendingFingerprint !== fingerprint && !text.includes(pending)) {
      payload = `${pending}\n\n${text}`;
    }

    let ok: boolean;
    if (options?.chunked === true) {
      // 中间正文轮：指纹/节流按「整轮正文」判定（上面的 slot 与指纹未变），
      // 投递则复用结果回包同款 chunkQqText 分片档位；首片走被动回复，续片
      // 一律主动消息（与 deliverResultLocked 的纪律一致，避免 seq 撞车被吞）。
      const profile = qqDetailProfile(this.config.resultDetail);
      const chunks = chunkQqText(payload, profile.chunkChars);
      ok = chunks.length > 0;
      for (let i = 0; i < chunks.length; i += 1) {
        // 首片被动优先（回复窗口还开着）；续发片主动优先，但同样保留被动回退
        // —— 主动额度也会用尽，不能把用户最后一条通道丢掉。
        const plan: QqDeliveryPlan = i === 0 ? "passive-first" : "active-first";
        const outcome = await this.deliverTaskTextWithRetry(task, chunks[i]!, undefined, { plan });
        if (!outcome.ok) {
          ok = false;
          break;
        }
      }
    } else {
      // dedupeKey 取**实际发出的正文**的指纹：合并补发后正文变了，key 必须
      // 跟着变 —— 否则同一次逻辑投递换了内容却复用同一个 msg_seq，会被平台
      // 当成重复消息静默去重（新内容丢失）。
      ok = await this.deliverTaskNotice(
        task,
        payload,
        `${branch}:${task.taskId}:${fingerprintText(payload)}`,
      );
    }
    if (ok) {
      // 只有投递成功才记指纹：失败不记账，下次刷新立即重试（绝不永久静默）。
      this.markProgressDelivered(slot, fingerprint);
      if (pendingFingerprint !== undefined && pendingFingerprint !== fingerprint) {
        // 被补发的那条也算送达（内容已随合并消息一起送到用户手上），
        // 记下来避免它稍后单独再来时被当成新的正文重发一遍。
        this.markProgressDelivered(slot, pendingFingerprint);
      }
      this.progressPendingTexts.delete(slot);
    } else {
      // 失败可观测：清掉尝试时刻让下次刷新立即重试；toast 已由
      // deliverTaskNotice 给出（「仍未送达 QQ」），这里补日志与归档事件。
      this.progressRefreshes.delete(slot);
      // 待补发的那条留在缓存里：下次窗口继续尝试补发（不丢内容）。
      this.log(`QQ 任务 ${task.taskId}：${branch} 消息投递失败，未记指纹，下次刷新重试`);
      await this.appendEvent("task_progress_undelivered", task.taskId, { branch });
    }
  }

  /** 这条正文在本格是否已成功送达过（最后一条指纹 + 补发时的历史指纹）。 */
  private hasDeliveredFingerprint(slot: string, fingerprint: string): boolean {
    if (this.progressFingerprints.get(slot) === fingerprint) return true;
    const delivered = this.progressDeliveredFingerprints.get(slot);
    return delivered ? delivered.has(fingerprint) : false;
  }

  /**
   * 记下「这条正文已成功送达」：最后一条指纹 + 已送达指纹集合。
   *
   * 集合按插入序淘汰最旧的（上限
   * {@link QQ_MAX_DELIVERED_FINGERPRINTS_PER_SLOT}），避免长时间多分支任务
   * 的记账无限增长。
   */
  private markProgressDelivered(slot: string, fingerprint: string): void {
    this.trackProgressSlot(this.progressFingerprints, slot, fingerprint);
    let delivered = this.progressDeliveredFingerprints.get(slot);
    if (!delivered) {
      delivered = new Set<string>();
      this.trackProgressSlot(this.progressDeliveredFingerprints, slot, delivered);
    }
    delivered.add(fingerprint);
    while (delivered.size > QQ_MAX_DELIVERED_FINGERPRINTS_PER_SLOT) {
      const oldest = delivered.values().next();
      if (oldest.done) break;
      delivered.delete(oldest.value);
    }
  }

  /**
   * 进度投递被节流时的**本地**回执（只进面板 toast / 日志，不发 QQ）。
   *
   * 每个最小间隔窗口最多一条：连点 5 次刷新最终是 1 条 QQ 消息 + 1 条本地
   * 提示，而不是 5 条重复 toast。两种原因分开措辞，用户能判断「是没变化」
   * 还是「发得太频繁」。
   */
  private notifyProgressThrottled(
    slot: string,
    taskId: string,
    at: number,
    unchanged: boolean,
  ): void {
    const previousNotice = this.progressNoticeAt.get(slot);
    if (
      previousNotice !== undefined &&
      at - previousNotice < QQ_PROGRESS_REFRESH_MIN_INTERVAL_MS
    ) {
      return;
    }
    this.trackProgressSlot(this.progressNoticeAt, slot, at);
    const id = shortTaskId(taskId);
    this.notify(
      unchanged
        ? this.translate("QQ 任务 {0} 已刷新：状态没有变化，消息不重复发送。", id)
        : this.translate(
            "QQ 任务 {0} 已刷新：消息最快每 {1} 秒一条。",
            id,
            Math.round(QQ_PROGRESS_REFRESH_MIN_INTERVAL_MS / 1000),
          ),
    );
  }

  /** 写进度类记账表并施加上限（delete + set 让最近使用的键排到末尾）。 */
  private trackProgressSlot<T>(map: Map<string, T>, slot: string, value: T): void {
    map.delete(slot);
    map.set(slot, value);
    while (map.size > QQ_MAX_TRACKED_PROGRESS_SLOTS) {
      const oldest = map.keys().next();
      if (oldest.done) break;
      map.delete(oldest.value);
    }
  }

  /** 幂等键窗口与归档保留期同源；关闭归档清理时键也永不过期。 */
  private get idempotencyTtlMs(): number {
    return this.taskRetentionDays > 0
      ? this.taskRetentionDays * 24 * 60 * 60_000
      : Number.POSITIVE_INFINITY;
  }

  /** 读幂等键：窗口内才命中，过期键 / 已回收任务的键当场回收。 */
  private readIdempotency(key: string): string | undefined {
    const entry = this.idempotency.get(key);
    if (!entry) return undefined;
    if (
      this.now() - entry.at >= this.idempotencyTtlMs ||
      (this.sweptTaskIds.has(entry.taskId) && !entry.reserved)
    ) {
      // 只在仍是同一条目时回收，避免误删后来写入的新值。
      if (this.idempotency.get(key) === entry) this.idempotency.delete(key);
      return undefined;
    }
    return entry.taskId;
  }

  /** 写幂等键：最近使用移到末尾，超限淘汰最旧，口径同进度槽位。 */
  private trackIdempotency(key: string, taskId: string, reserved: boolean): void {
    this.idempotency.delete(key);
    this.idempotency.set(key, { taskId, at: this.now(), reserved });
    while (this.idempotency.size > QQ_MAX_TRACKED_IDEMPOTENCY_KEYS) {
      const oldest = this.idempotency.keys().next();
      if (oldest.done) break;
      this.idempotency.delete(oldest.value);
    }
  }

  /** 回滚 reserve: 占位键；只有仍是本次占位才删，绝不误删已定稿的真实键。 */
  private releaseIdempotencyReservation(key: string, reservation: string): void {
    const entry = this.idempotency.get(key);
    if (entry?.reserved && entry.taskId === reservation) this.idempotency.delete(key);
  }

  /**
   * 运行期回收陈旧的终态任务内存条目（归档清理仍由 start() 的 prune 负责）。
   * 写入时顺带调用，避免长驻进程里 tasks 只增不减；非终态任务永不清理。
   */
  private sweepTaskMemory(): void {
    if (this.taskRetentionDays <= 0) return;
    const cutoff = this.now() - this.taskRetentionDays * 24 * 60 * 60_000;
    for (const [taskId, task] of this.tasks) {
      if (!isTerminalStatus(task.status) || task.updatedAt >= cutoff) continue;
      this.tasks.delete(taskId);
      this.clearTaskRuntimeSlots(taskId);
      this.recentOutboundText.delete(taskId);
      this.idempotency.delete(task.idempotencyKey);
      // 墓碑让仍持有旧快照的迟到提交无法复活已收尾任务；按插入序限容量。
      this.sweptTaskIds.delete(taskId);
      this.sweptTaskIds.add(taskId);
      while (this.sweptTaskIds.size > QQ_MAX_TRACKED_IDEMPOTENCY_KEYS) {
        const oldest = this.sweptTaskIds.values().next();
        if (oldest.done) break;
        this.sweptTaskIds.delete(oldest.value);
      }
    }
  }

  /** 任务终态 / 归档清理后，删除其全部进度记账键（`taskId:` 前缀）。 */
  private clearTaskRuntimeSlots(taskId: string): void {
    const prefix = `${taskId}:`;
    // 短窗正文的外层键是裸 taskId，不在前缀循环里，按精确键单独回收。
    this.recentOutboundText.delete(taskId);
    for (const map of [
      this.progressRefreshes,
      this.progressFingerprints,
      this.progressNoticeAt,
      this.progressPendingTexts,
      this.progressDeliveredFingerprints,
    ]) {
      for (const key of map.keys()) {
        if (key.startsWith(prefix)) map.delete(key);
      }
    }
  }

  /**
   * unbind 特权判定（结果带明确中文拒绝原因，供既有 deliver 通道回执）。
   *
   * 安全约束：binderOpenid 在 SecretStorage 不可达时退化为白名单首项，仅用于
   * notifyBoundUser 的消息目标。该退化值**不得**授予「全局下线 + 清空授权」：
   * 首项可能是面板人工放行的普通用户。绑定者分支因此要求 binderIdentityKnown，
   * 只有显式注入的绑定者或显式管理员才放行；身份未知时给出专门拒绝原因。
   */
  private checkUnbindPrivilege(
    openid: string,
  ): { ok: true } | { ok: false; reason: string } {
    const id = typeof openid === "string" ? openid.trim() : "";
    if (!id) return { ok: false, reason: "缺少发送者标识，无法解绑。" };
    if (this.adminOpenids.has(id)) return { ok: true };
    if (this.binderIdentityKnown && this.binderOpenid.length > 0 && id === this.binderOpenid) {
      return { ok: true };
    }
    if (!this.binderIdentityKnown && this.binderOpenid.length > 0 && id === this.binderOpenid) {
      return {
        ok: false,
        reason:
          "无法确定扫码绑定者身份（绑定凭据暂不可读），出于安全考虑拒绝解绑。" +
          "请在面板直接解除绑定，或恢复凭据后重试。",
      };
    }
    return { ok: false, reason: "仅扫码绑定者或管理员可执行 /qq unbind。" };
  }

  /** openid 是否可用于解绑（布尔包装，供二次确认入口复用）。 */
  private isUnbindPrivileged(openid: string): boolean {
    return this.checkUnbindPrivilege(openid).ok;
  }

  /** 解绑二次确认码：6 位密码学随机（比 4 位审批码更高的一性强度）。 */
  private generateUnbindConfirmCode(): string {
    return String(randomInt(0, 1_000_000)).padStart(6, "0");
  }

  /**
   * 解绑二次确认入口：纯数字回复命中发起者自己的确认槽位才真正解绑。
   *
   * 槽位按 senderId 索引，因此群里其他人即使看到验证码也无法代确认；
   * 命中即消费（一次性），权限在等待期间被撤销时重新判定。
   */
  private async tryConsumeUnbindConfirm(msg: InboundMessage, rawText: string): Promise<boolean> {
    const openid = typeof msg?.senderId === "string" ? msg.senderId.trim() : "";
    if (!openid) return false;
    const pending = this.pendingUnbindConfirms.get(openid);
    if (!pending) return false;
    if (typeof rawText !== "string" || rawText.trim() !== pending.code) return false;

    this.pendingUnbindConfirms.delete(openid);
    clearTimeout(pending.timer);
    if (!this.isUnbindPrivileged(openid)) {
      await this.deliver(msg, "解绑权限已被撤销，本次确认无效。");
      return true;
    }

    let result: { ok: boolean; message: string };
    try {
      result = await this.host.unbindAccount();
    } catch (error) {
      result = { ok: false, message: errorText(error) };
    }
    this.log(`QQ 用户 ${maskQqOpenId(openid)} 完成解绑二次确认：${result.ok ? "成功" : "失败"}`);
    await this.deliver(msg, result.message);
    return true;
  }

  /** 确认码超时：只清槽位、停表，不执行任何解绑。 */
  private async expireUnbindConfirm(openid: string, code: string): Promise<void> {
    const pending = this.pendingUnbindConfirms.get(openid);
    if (!pending || pending.code !== code) return;
    this.pendingUnbindConfirms.delete(openid);
    clearTimeout(pending.timer);
    try {
      await this.deliver(
        { chatType: pending.chatType, chatId: pending.chatId },
        `解绑确认码已超时（${Math.round(QQ_UNBIND_CONFIRM_TIMEOUT_MS / 60_000)} 分钟），未执行解绑。请重新发送 /qq unbind。`,
      );
    } catch (error) {
      this.log(`QQ 解绑确认超时通知失败：${errorText(error)}`);
    }
  }

  // -------------------------------------------------------------------------
  // 命令路由
  // -------------------------------------------------------------------------

  private async runCommand(msg: InboundMessage, intent: QqCommandIntent): Promise<void> {
    switch (intent.kind) {
      case "task":
        // 已在 handleInboundMessage 中分流，防御性兜底。
        await this.createTaskFromMessage(msg, intent.prompt);
        return;
      case "help":
        await this.deliver(msg, buildQqHelpText());
        return;
      case "unbind": {
        const openid = typeof msg.senderId === "string" ? msg.senderId.trim() : "";
        const privilege = this.checkUnbindPrivilege(openid);
        if (!privilege.ok) {
          // 白名单只授权「派任务」，不授权拆掉整条通道：只有扫码者本人或
          // 显式管理员可以发起解绑。绑定者身份未知时 reason 会明确说明
          // 「凭据不可读」，走同一条 deliver 通道如实回执拒绝原因。
          this.log(`QQ 拒绝 ${maskQqOpenId(openid)} 的 unbind 请求：${privilege.reason}`);
          await this.deliver(msg, `没有权限解除绑定：${privilege.reason}`);
          return;
        }
        // 二次确认：第一步只发一次性确认码，绝不直接调用 host.unbindAccount()。
        const previous = this.pendingUnbindConfirms.get(openid);
        const code = previous?.code ?? this.generateUnbindConfirmCode();
        const at = this.now();
        const timer = setTimeout(() => {
          void this.expireUnbindConfirm(openid, code);
        }, QQ_UNBIND_CONFIRM_TIMEOUT_MS);
        timer.unref?.();
        if (previous) clearTimeout(previous.timer);
        this.pendingUnbindConfirms.set(openid, {
          code,
          at,
          chatType: msg.chatType,
          chatId: msg.chatId,
          timer,
        });
        this.log(`QQ 用户 ${maskQqOpenId(openid)} 发起解绑二次确认`);
        await this.deliver(
          msg,
          [
            "解除绑定会让机器人全局下线并清空本地授权，且影响所有使用者。",
            `确认请回复验证码 ${code}（${Math.round(QQ_UNBIND_CONFIRM_TIMEOUT_MS / 60_000)} 分钟内有效）。`,
          ].join("\n"),
        );
        return;
      }
      case "status": {
        const profile = qqDetailProfile(this.config.resultDetail);
        if (!intent.taskId) {
          await this.deliver(msg, this.formatRecentTasks());
          return;
        }
        const resolved = this.resolveTaskRef(intent.taskId);
        if (resolved.kind !== "found") {
          await this.deliverResolveFailure(msg, intent.taskId, resolved);
          return;
        }
        await this.deliver(msg, formatQqTaskSummary(resolved.task, profile.detail));
        return;
      }
      case "result": {
        const resolved = this.resolveTaskRef(intent.taskId);
        if (resolved.kind !== "found") {
          await this.deliverResolveFailure(msg, intent.taskId, resolved);
          return;
        }
        const profile = qqDetailProfile(this.config.resultDetail);
        await this.deliver(msg, formatQqTaskSummary(resolved.task, profile.detail));
        return;
      }
      case "diff": {
        const resolved = this.resolveTaskRef(intent.taskId);
        if (resolved.kind !== "found") {
          await this.deliverResolveFailure(msg, intent.taskId, resolved);
          return;
        }
        await this.deliver(msg, this.formatDiff(resolved.task));
        return;
      }
      case "stop":
      case "approve":
      case "deny":
      case "answer":
      case "merge":
      case "discard": {
        const resolved = this.resolveTaskRef(intent.taskId);
        if (resolved.kind !== "found") {
          await this.deliverResolveFailure(msg, intent.taskId, resolved);
          return;
        }
        const text =
          intent.kind === "approve"
            ? intent.code
            : intent.kind === "answer"
              ? intent.text
              : undefined;
        await this.handleTaskAction(
          resolved.task.taskId,
          intent.kind,
          text,
          {
            ...(intent.kind === "discard" && intent.force === true ? { force: true } : {}),
            actorOpenid: msg.senderId,
          },
        );
        return;
      }
    }
  }

  private formatRecentTasks(): string {
    const recent = this.listTasks().slice(0, QQ_RECENT_TASK_LIMIT);
    const lines = ["最近的 QQ 任务"];
    if (recent.length === 0) {
      lines.push("  （暂无任务）");
      return lines.join("\n");
    }
    for (const item of recent) {
      lines.push(
        `  ${item.shortId}  ${qqTaskStatusLabel(item.status)}  ${item.promptPreview || "（无描述）"}`,
      );
    }
    return lines.join("\n");
  }

  private formatDiff(task: QqTask): string {
    const changes = task.result?.changes ?? [];
    if (changes.length === 0) {
      return `任务 ${taskDisplayTitle(task)} 没有记录的改动。`;
    }
    const lines = [`任务 ${taskDisplayTitle(task)} 改动（${changes.length} 个文件）`];
    for (const change of changes.slice(0, 30)) {
      lines.push(`  +${change.additions} -${change.deletions}  ${change.path}`);
    }
    if (changes.length > 30) {
      lines.push(`  … 另有 ${changes.length - 30} 个文件`);
    }
    return lines.join("\n");
  }

  private async deliverResolveFailure(
    msg: InboundMessage,
    ref: string,
    resolved: Exclude<TaskRefResolution, { kind: "found" }>,
  ): Promise<void> {
    if (resolved.kind === "ambiguous") {
      const ids = resolved.matches.map((task) => shortTaskId(task.taskId)).join("、");
      await this.deliver(
        msg,
        `任务编号「${ref}」命中 ${resolved.matches.length} 个任务（${ids}），请输入更长的编号。`,
      );
      return;
    }
    await this.deliver(msg, `未找到任务「${ref}」。`);
  }

  // -------------------------------------------------------------------------
  // 查询
  // -------------------------------------------------------------------------

  /** 看板投影：按 updatedAt 降序。 */
  listTasks(): QqTaskUi[] {
    return [...this.tasks.values()]
      .sort((a, b) => b.updatedAt - a.updatedAt || a.taskId.localeCompare(b.taskId))
      .map((task) => this.toUi(task));
  }

  /** 按完整 id（或唯一短 id）取任务；找不到 / 歧义返回 null。 */
  getTask(taskId: string): QqTask | null {
    const resolved = this.resolveTaskRef(taskId);
    return resolved.kind === "found" ? resolved.task : null;
  }

  private toUi(task: QqTask): QqTaskUi {
    const ui: QqTaskUi = {
      taskId: task.taskId,
      shortId: shortTaskId(task.taskId),
      chatType: task.source.chatType,
      // 看板投影是 UI 面：openid / 群号一律脱敏（完整值只留在任务记录与授权
      // 存储里）。webview 也做过一次 mask，两次结果一致（幂等）。
      chatId: maskQqOpenId(task.source.chatId),
      senderId: maskQqOpenId(task.source.senderId),
      status: task.status,
      policy: task.policy.remotePolicy,
      channel: this.taskChannel(task),
      promptPreview: previewPrompt(task.payload.prompt),
      createdAt: task.createdAt,
      updatedAt: task.updatedAt,
    };
    const branch = task.correlation.branch ?? task.result?.branch;
    if (branch) ui.branch = branch;
    // 稳定关联：权威关联字段进投影，让 webview 反查子会话时按 id 精确命中，
    // 不再靠可能被改过的标题 / 共享分支猜。旧归档没有该字段，投影也就不带，
    // 反查自然回退到旧路径，行为与引入前一致。
    if (task.correlation.superSessionId) ui.superSessionId = task.correlation.superSessionId;
    if (task.result) {
      ui.changes = task.result.changes.length;
      ui.additions = task.result.changes.reduce((sum, change) => sum + change.additions, 0);
      ui.deletions = task.result.changes.reduce((sum, change) => sum + change.deletions, 0);
    }
    if (task.result?.stopReason) ui.stopReason = task.result.stopReason;
    // 两个错误维度并存可见：执行失败与回包失败是独立事件（任务可以同时执行
    // 失败且回包失败），用互斥覆盖会把回包失败从看板上抹掉，只剩 toast。
    // 取消是用户主动动作，不是执行故障：`failure` 字段保留给状态机，展示
    // 文案走中性分支（「已取消（…）」），不再显示「执行失败」。
    const errors: string[] = [];
    if (task.failure?.message) {
      const code = task.failure.code;
      errors.push(
        // 丢弃被拒 / 失败是用户动作的回执，不是执行故障：措辞必须区分开，
        // 否则「任务成功但没丢掉」会被读成「任务执行失败」。
        code === "discard_refused"
          ? `丢弃被拒绝：${task.failure.message}`
          : code === "discard_failed"
            ? `丢弃失败：${task.failure.message}`
            : task.status === "canceled"
              ? `已取消（${task.failure.message}）`
              : code === "cancel_failed"
                ? `取消失败：${task.failure.message}`
                : `执行失败：${task.failure.message}`,
      );
    }
    if (task.deliveryError) errors.push(`回包失败：${task.deliveryError}`);
    if (errors.length > 0) ui.errorMessage = errors.join("；");
    if (task.discard?.message) ui.discardNote = task.discard.message;
    if (task.pending) {
      ui.pending = { kind: task.pending.kind, summary: task.pending.text };
    }
    return ui;
  }

  /**
   * 编号解析：完整 id 精确命中优先；否则按 id / 短 id 前缀匹配。
   * 只有唯一命中才生效，多命中明确报歧义（不猜一个「看起来最像」的）。
   */
  private resolveTaskRef(ref: string): TaskRefResolution {
    const needle = (typeof ref === "string" ? ref : "").trim();
    if (!needle) return { kind: "not_found" };
    const lower = needle.toLowerCase();

    const exact = [...this.tasks.values()].filter(
      (task) =>
        task.taskId.toLowerCase() === lower || shortTaskId(task.taskId).toLowerCase() === lower,
    );
    if (exact.length === 1) return { kind: "found", task: exact[0]! };
    if (exact.length > 1) return { kind: "ambiguous", matches: exact };

    const prefixed = [...this.tasks.values()].filter(
      (task) =>
        task.taskId.toLowerCase().startsWith(lower) ||
        shortTaskId(task.taskId).toLowerCase().startsWith(lower),
    );
    if (prefixed.length === 1) return { kind: "found", task: prefixed[0]! };
    if (prefixed.length > 1) return { kind: "ambiguous", matches: prefixed };
    return { kind: "not_found" };
  }

  // -------------------------------------------------------------------------
  // 落盘 / 通知 / 投递
  // -------------------------------------------------------------------------

  private async commitStatus(
    task: QqTask,
    next: QqTaskStatus,
    patch?: Partial<QqTask>,
  ): Promise<QqTask> {
    // 已被 sweep 回收的终态任务：即便调用方还攥着旧的非终态快照，也不允许
    // 借 `?? task` 的 fallback 绕过终态粘性把任务写活。
    if (this.sweptTaskIds.has(task.taskId)) {
      this.log(`QQ 任务 ${task.taskId}：已回收的终态任务，忽略 ${next} 提交`);
      return task;
    }
    const latest = this.tasks.get(task.taskId) ?? task;

    // 终态粘性优先：任务一旦收尾，任何后续提交（迟到的执行体事件、重复的
    // 刷新、带 status 的补丁）都不得改写它 —— 否则一个 noop 分支里的 patch
    // 就能把 terminated 的任务改回 pending / running。这里直接拒绝并留痕。
    if (isTerminalStatus(latest.status)) {
      this.log(
        `QQ 任务 ${task.taskId}：终态 ${latest.status} 粘性，忽略 ${next} 提交` +
          (patch && Object.keys(patch).length > 0 ? "（含补丁）" : ""),
      );
      return latest;
    }

    // 空补丁（undefined 或无任何键）没有可写内容：直接返回，绝不为了「提交」
    // 再落一次盘。
    if (!patch || Object.keys(patch).length === 0) {
      const at = this.now();
      const outcome = transitionQqTask(latest, next, at);
      if (outcome.noop) {
        if (outcome.error) this.log(`QQ 任务 ${task.taskId}：${outcome.error.message}`);
        return latest;
      }
      const updated = outcome.task;
      await this.persist(updated);
      this.notify(
        this.translate("QQ 任务 {0} → {1}", shortTaskId(updated.taskId), qqTaskStatusLabel(updated.status)),
      );
      return updated;
    }

    const at = this.now();
    const outcome = transitionQqTask(latest, next, at);
    // 补丁不允许携带 status：状态只能经由 next 迁移，避免「迁移是 noop、
    // 补丁却把状态改了」这条隐式通道。
    const safePatch: Partial<QqTask> = { ...patch };
    delete safePatch.status;
    let updated: QqTask;
    if (outcome.noop) {
      if (outcome.error) {
        this.log(`QQ 任务 ${task.taskId}：${outcome.error.message}`);
      }
      updated = { ...latest, ...safePatch, updatedAt: Math.max(latest.updatedAt, at) };
    } else {
      updated = { ...outcome.task, ...safePatch };
    }
    if (updated.updatedAt < at) updated = { ...updated, updatedAt: at };
    await this.persist(updated);
    if (!outcome.noop) {
      this.notify(
        this.translate("QQ 任务 {0} → {1}", shortTaskId(updated.taskId), qqTaskStatusLabel(updated.status)),
      );
    }
    return updated;
  }

  private async persist(task: QqTask): Promise<void> {
    const previous = this.tasks.get(task.taskId);
    this.tasks.set(task.taskId, task);
    this.trackIdempotency(task.idempotencyKey, task.taskId, false);
    await this.store.saveTask(task as unknown as QqTaskRecord);
    // 终态任务的进度/刷新记账不再有用：联动清掉，防止按 taskId 无界增长。
    if (isTerminalStatus(task.status)) this.clearTaskRuntimeSlots(task.taskId);
    // 长驻进程里任务表只靠 start() 清理不够：每次落盘顺带回收超期的终态条目。
    this.sweepTaskMemory();
    // 只有真变了才通知：同一份记录被重复 persist（例如收尾后的回包写回）
    // 不该再推一次快照。比较的是「看板会展示的关键字段集合」：updatedAt 是
    // 必变项，但同毫秒内只有 pending / result / failure / correlation 变化的
    // 迁移也要推一次 —— 这些字段只在真变化时被替换成新对象，引用比较足够。
    if (!previous || qqTaskProjectionChanged(previous, task)) {
      this.changed();
    }
  }

  /** 通知宿主刷新投影；回调抛错不能打断任务链路。 */
  private changed(): void {
    try {
      this.onChanged();
    } catch (error) {
      this.log(`QQ 任务投影刷新失败：${errorText(error)}`);
    }
  }

  private async appendEvent(type: string, taskId?: string, detail?: unknown): Promise<void> {
    const event: QqTaskEvent = { type, ts: this.now() };
    if (taskId) event.taskId = taskId;
    if (detail !== undefined) event.detail = detail;
    try {
      await this.store.appendEvent(event);
    } catch (error) {
      this.log(`QQ 事件写入失败（${type}）：${errorText(error)}`);
    }
  }

  private notify(text: string): void {
    try {
      this.host.notify(text);
    } catch (error) {
      this.log(`QQ 通知失败：${errorText(error)}`);
    }
  }

  private async deliver(
    msg: Pick<InboundMessage, "chatType" | "chatId">,
    text: string,
    replyToMsgId?: string,
    dedupeKey?: string,
  ): Promise<boolean> {
    return (await this.deliverOutcome(msg, text, replyToMsgId, dedupeKey)).ok;
  }

  /** 底层投递：完整返回 `ok` 与适配器的 `retryable` 判定，供重试循环短路。 */
  private async deliverOutcome(
    msg: Pick<InboundMessage, "chatType" | "chatId">,
    text: string,
    replyToMsgId?: string,
    dedupeKey?: string,
  ): Promise<QqDeliveryOutcome> {
    const payload: QqServiceDeliverInput = {
      chatType: msg.chatType,
      chatId: msg.chatId,
      text,
    };
    if (replyToMsgId) payload.replyToMsgId = replyToMsgId;
    if (dedupeKey) payload.dedupeKey = dedupeKey;
    try {
      const outcome = await this.host.deliver(payload);
      // 平台拒绝的原始文案（含错误码）必须原样带上来：上层要靠它留痕，
      // 绝不在这里把拒绝原因吞成一句「发送失败」。
      if (!outcome.ok && typeof outcome.error === "string" && outcome.error.trim()) {
        this.log(`QQ 消息投递被拒：${outcome.error.trim()}`);
      }
      return outcome;
    } catch (error) {
      const message = errorText(error);
      this.log(`QQ 消息投递失败：${message}`);
      // host 抛错无法判定确定性：按可重试处理（保守一侧）。
      return { ok: false, retryable: true, error: message };
    }
  }

  private async deliverTask(
    task: QqTask,
    text: string,
    dedupeKey?: string,
  ): Promise<boolean> {
    return (
      await this.deliverOutcome(
        { chatType: task.source.chatType, chatId: task.source.chatId },
        text,
        task.source.msgId,
        dedupeKey,
      )
    ).ok;
  }

  /**
   * 审批 / 进度类通知的投递：失败时本地提示并**重试一次**。
   *
   * 为什么单独一条：`deliverTask` 只尝试一次，而审批请求、审批结果、进度快照
   * 这类消息发不出去时用户全程无感（审批还会在 4 分钟后被自动拒绝）。重试
   * 沿用同一个 `dedupeKey`（adapter 复用同一 `msg_seq`），平台按
   * `(msg_id, msg_seq)` 去重，重试不会刷出重复消息。
   */
  private async deliverTaskNotice(
    task: QqTask,
    text: string,
    dedupeKey?: string,
  ): Promise<boolean> {
    if (await this.deliverTask(task, text, dedupeKey)) return true;
    this.notify(this.translate("QQ 任务 {0} 的通知未能送达，正在重试一次", shortTaskId(task.taskId)));
    if (await this.deliverTask(task, text, dedupeKey)) return true;
    this.notify(this.translate("QQ 任务 {0} 的通知仍未送达 QQ", shortTaskId(task.taskId)));
    return false;
  }

  /**
   * 任务侧文本的投递：按 {@link QqDeliveryPlan} 走通道，**失败必须回退到
   * 另一条通道**。
   *
   * 为什么要两条路：QQ 的被动回复绑定在用户那条消息上，回复窗口有限；长任务
   * 跑完时窗口往往已经关掉，只有主动消息还能送到。可反过来，主动消息要额度，
   * 额度用尽平台会以业务错误码拒绝（实测 40054「主动消息额度已用尽」）。
   * **两条通道都会失败**，所以任何投递都不能只有一条路 —— 旧实现给最终
   * 答复强制走主动消息（`forceActive`），一旦主动额度用尽就把用户的最终
   * 答复**静默丢弃**：既没有第二条通道可退，面板与归档里也没有任何痕迹。
   *
   * 现在的纪律：先走计划里的那条，失败立刻回退到另一条；两条都不成时把
   * **平台错误码与文案**如实带回（`error`），由调用方留痕，绝不假装送达。
   *
   * 平台边界（口径来自 QQ 开放平台机器人消息 API 的社区/文档共识，**未实测
   * 核验**，具体数字以官方文档为准）：同一个 `msg_id` 的被动回复条数有限
   * （常见口径 5 条，超限后平台拒绝该次发送）。一条任务的完整回包链
   * （已受理 ack + 审批请求 + 审批结果 + 终态结果，还可能多片分片）可能撞上
   * 这个上限；超限后只能退回主动消息额度 —— 主动消息没有 `(msg_id, msg_seq)`
   * 去重键，重试失败时可能重复，这是已知且如实接受的取舍。
   */
  private async deliverTaskText(
    task: QqTask,
    text: string,
    dedupeKey?: string,
    options?: { plan?: QqDeliveryPlan },
  ): Promise<QqDeliveryOutcome> {
    const plan = options?.plan ?? "passive-first";
    // 被动回复必须带 msg_id；没有 msg_id 时这条通道根本不存在，直接跳过。
    const canPassive =
      typeof task.source.msgId === "string" && task.source.msgId.trim().length > 0;
    const channels: Array<"passive" | "active"> =
      plan === "active-only"
        ? ["active"]
        : plan === "active-first"
          ? ["active", "passive"]
          : ["passive", "active"];
    const failures: string[] = [];
    let lastRetryable: boolean | undefined;
    let deterministic = false;
    for (const channel of channels) {
      if (channel === "passive" && !canPassive) continue;
      const outcome = await this.deliverOutcome(
        { chatType: task.source.chatType, chatId: task.source.chatId },
        text,
        channel === "passive" ? task.source.msgId : undefined,
        // dedupeKey 只对被动回复有意义（主动消息不带 msg_id，没有去重键）。
        channel === "passive" ? dedupeKey : undefined,
      );
      if (outcome.ok) return outcome;
      const label = channel === "passive" ? "被动回复" : "主动消息";
      const reason = outcome.error && outcome.error.trim() ? outcome.error.trim() : "未知原因";
      this.log(`QQ 任务 ${task.taskId}：${label}投递失败（${reason}）`);
      failures.push(`${label}：${reason}`);
      lastRetryable = outcome.retryable;
      // 确定性拒绝（4xx / 参数不合法）：重试整个 attempt 只会得到同一份拒绝。
      if (outcome.retryable === false) deterministic = true;
    }
    // 两条通道都失败：把每条通道的拒绝原因（含平台错误码）如实带回。
    return {
      ok: false,
      retryable: deterministic ? false : lastRetryable,
      error: failures.join("；"),
    };
  }

  /**
   * 带有限重试的投递。
   *
   * 取舍：只对适配器返回的失败重试，无法绝对判定「超时但其实已送达」的情形。
   * 两条去重防线：
   *  1. 同一次逻辑投递（含全部重试）共用一个 `dedupeKey`，adapter 复用同一个
   *     `msg_seq` —— 平台按 `(msg_id, msg_seq)` 去重，重试是幂等的，不会把
   *     「超时但其实已送达」的重试刷成第二条消息；
   *  2. 适配器明确判定 `retryable === false`（4xx / 参数不合法这类确定性
   *     拒绝）时直接短路，不再烧重试窗口 —— 重试只会得到同一份拒绝。
   *
   * 返回值带 `error`：两条通道都失败时把平台拒绝原因带回给调用方留痕。
   */
  private async deliverTaskTextWithRetry(
    task: QqTask,
    text: string,
    dedupeKey?: string,
    options?: { plan?: QqDeliveryPlan },
  ): Promise<{ ok: boolean; error?: string }> {
    // 调用方没给 key 时，为这一条逻辑消息分配一个新的递增 key（同一逻辑消息
    // 的全部重试共用它，adapter 据此复用同一个 msg_seq）。
    const key = dedupeKey ?? `task:${task.taskId}:${++this.deliverySeqCounter}`;
    let lastError: string | undefined;
    for (let attempt = 1; attempt <= QQ_DELIVERY_ATTEMPTS; attempt += 1) {
      const outcome = await this.deliverTaskText(task, text, key, options);
      if (outcome.ok) return { ok: true };
      if (outcome.error) lastError = outcome.error;
      if (outcome.retryable === false) break;
      if (attempt < QQ_DELIVERY_ATTEMPTS && this.deliveryRetryDelayMs > 0) {
        await new Promise<void>((resolve) => {
          const timer = setTimeout(resolve, this.deliveryRetryDelayMs * attempt);
          timer.unref?.();
        });
      }
    }
    return lastError ? { ok: false, error: lastError } : { ok: false };
  }

  /**
   * 终态结果回包（**幂等**）。
   *
   * `resultDeliveredAt` 一旦写上就说明同一份结果已经送达，自动路径（收尾 /
   * 刷新 / 重启恢复）直接跳过 —— 重试、重复事件与宿主重启都不会把结果重复
   * 推给用户；投递失败则写入 `deliveryError` 并本地提示（不静默丢弃），此时
   * 后续刷新会再次尝试，成功后才补上 `resultDeliveredAt`。
   *
   * 并发纪律：锚点**不是锁** —— 它要等全部分片发完才落盘，投递窗口（单次
   * 发送 10s 超时 + 重试退避）内再触发会被读到「未投递」。所以这里用
   * `deliveringResults` 在飞标记兜底：投递进行中的再次触发直接复用同一次
   * 投递（返回内存里的当前任务），绝不重复发送。
   */
  private async deliverResult(
    task: QqTask,
    options?: { plan?: QqDeliveryPlan },
  ): Promise<QqTask> {
    if (task.resultDeliveredAt !== undefined) return task;
    // 纵深防御：只有终态任务才允许走回包。非终态任务没有可信的摘要与停止
    // 原因，把「中间结果」写进锚点会让真正的终态结果永远送不出去（旧实现的
    // 运行中刷新就是这么抑制最终回包的）。
    if (!isTerminalStatus(task.status)) return task;
    const inflight = this.deliveringResults.get(task.taskId);
    // 并发触发（提交收尾 / 刷新 / 重启补发交叠）await 同一次投递：拿到的是
    // 真正收尾后的任务。旧实现直接返回内存快照，调用方以为刷新生效，实际
    // 什么也没发生。
    if (inflight) return await inflight;
    const run = this.deliverResultLocked(task, options).finally(() => {
      this.deliveringResults.delete(task.taskId);
    });
    this.deliveringResults.set(task.taskId, run);
    return await run;
  }

  /** 分片内容的稳定指纹（djb2，非加密用途）：识别「同一份结果的分片序列」。 */
  private async deliverResultLocked(
    task: QqTask,
    options?: { plan?: QqDeliveryPlan },
  ): Promise<QqTask> {
    const profile = qqDetailProfile(this.config.resultDetail);
    // 投递开始时给 result 拍指纹：收尾时只有内容没被改写，才允许把这次投递
    // 记成「新结果已送达」。否则投递窗口（可达数十秒）里刷新换上的新内容会
    // 被旧内容的成功回包顺带标成已送达，永远不再发出去。
    const resultSignature = signature(task.result);
    // 空摘要也要有一条如实的说明，不能只回一行「状态 成功」看着像丢了内容。
    const base = formatQqTaskSummary(task, profile.detail);
    const text =
      task.result && task.result.summary.trim().length === 0
        ? `${base}\n摘要  ${QQ_EMPTY_SUMMARY_NOTICE}`
        : base;
    // 分片：单片长度不得超过该档位的单条预算（超长兜底见 buildDeliveryChunks）。
    // 每一片都是一条独立消息（首片按计划、续片主动优先），片数越多越可能
    // 在中途被平台拒（额度用尽 / 频率限制）；被拒的那一片还有「压缩版」兜底
    // （见下方循环），不会整片无声丢失。
    const chunks = this.buildDeliveryChunks(text, profile);
    const fingerprint = fingerprintChunks(chunks);
    // 上一轮部分失败时已送达的片数：内容指纹一致才续发（跳过已确认送达的
    // 片，不把收到的几片重复推给用户）；结果文本或分片档位变了就从头重发
    // —— 宁可重复也不让摘要缺一块。
    const anchor = task.resultDeliveredChunks;
    const skip =
      anchor && anchor.fingerprint === fingerprint
        ? Math.min(Math.max(0, Math.floor(anchor.count)), chunks.length)
        : 0;

    let ok = chunks.length > 0;
    let deliveredCount = skip;
    /** 最后一次失败的原因（含平台错误码与文案），用于留痕。 */
    let failureReason: string | undefined;
    for (let i = skip; i < chunks.length; i += 1) {
      // 首片走计划里的通道（默认被动回复；长任务的最终答复是主动优先）；
      // 续发分片一律**主动优先**，但同样保留被动回退 —— 主动额度也可能用尽，
      // 绝不能因为「续发片历来只走主动」就把用户最后一条通道也丢掉。
      const plan: QqDeliveryPlan = i === 0 ? (options?.plan ?? "passive-first") : "active-first";
      const chunk = chunks[i]!;
      const outcome = await this.deliverTaskTextWithRetry(task, chunk, undefined, { plan });
      if (outcome.ok) {
        deliveredCount = i + 1;
        continue;
      }
      // 两条通道都失败：这一片可能被平台按「太长」拒收。用**压缩版**再兜底
      // 一次（「摘要 + 完整内容见面板」）—— 整片因为超长被拒时不该彻底丢失，
      // 读者至少拿到结论，完整正文仍在 iFlow 面板里。
      //
      // 只在「该片确实过长」时才兜底：短片被拒（例如额度用尽）重发压缩版只会被
      // 同样拒掉，白白多烧一次投递。
      const compressed = compressQqChunk(chunk, profile);
      if (compressed !== chunk) {
        const fallback = await this.deliverTaskText(task, compressed, undefined, { plan });
        if (fallback.ok) {
          this.log(
            `QQ 任务 ${shortTaskId(task.taskId)}：第 ${i + 1} 片原文未送达，已用压缩版兜底（${QQ_PANEL_FULL_CONTENT_NOTICE}）`,
          );
          deliveredCount = i + 1;
          continue;
        }
        failureReason = outcome.error ?? fallback.error;
      } else {
        failureReason = outcome.error;
      }
      ok = false;
      break;
    }

    const current = this.tasks.get(task.taskId) ?? task;
    const at = this.now();
    if (signature(current.result) !== resultSignature) {
      const stale: QqTask = {
        ...current,
        resultDeliveryAttemptAt: at,
        deliveryError: QQ_RESULT_CHANGED_WHILE_DELIVERING,
      };
      await this.persist(stale);
      await this.appendEvent("task_result_undelivered", stale.taskId, {
        error: stale.deliveryError,
      });
      this.notify(
        this.translate("QQ 任务 {0} {1}", shortTaskId(task.taskId), this.translate(QQ_RESULT_CHANGED_WHILE_DELIVERING)),
      );
      return stale;
    }
    // 两条通道都失败时把平台错误码写进任务记录：**不能只剩一句「未能送达」**，
    // 用户与运维都要知道是被额度用尽（40054）、回复窗口过期还是频率限制。
    const undeliveredReason = failureReason
      ? `${QQ_RESULT_UNDELIVERED}：${failureReason}`
      : QQ_RESULT_UNDELIVERED;
    const patched: QqTask = ok
      ? {
          ...current,
          resultDeliveredAt: Math.max(current.updatedAt, at),
          resultDeliveredChunks: undefined,
          resultDeliveryAttemptAt: at,
          deliveryError: undefined,
        }
      : {
          ...current,
          resultDeliveryAttemptAt: at,
          // deliveredCount > 0 时失败的片一定走主动消息路径（首片被动回复在
          // i === 0 且非重启补发时才用，失败即 deliveredCount === 0）：如实
          // 写出「已送达 P/N 片 + 剩余因主动消息不可用未送达」，并给用户一条
          // 可执行的补救路径（/qq result 重新获取）。绝不虚报「整体失败」或
          // 「已送达」的中间态。
          deliveryError:
            deliveredCount > 0
              ? `结果未能送达 QQ：已送达 ${deliveredCount}/${chunks.length} 片，剩余 ${chunks.length - deliveredCount} 片因主动消息不可用未送达${failureReason ? `（${failureReason}）` : ""}。可回复 /qq result ${shortTaskId(task.taskId)} 重新获取（续发只补未送达的片，不重复已收内容）`
              : undeliveredReason,
          // 锚点与错误一起写：只有确认送达的片才计数，绝不虚构送达状态。
          resultDeliveredChunks:
            deliveredCount > 0 ? { count: deliveredCount, fingerprint } : undefined,
        };
    await this.persist(patched);

    if (ok) {
      await this.appendEvent("task_result_delivered", task.taskId);
    } else {
      // 归档事件带平台错误码：这是「静默丢弃」变成「可追溯丢弃」的关键。
      await this.appendEvent("task_result_undelivered", task.taskId, {
        error: patched.deliveryError,
        ...(failureReason ? { platformError: failureReason } : {}),
      });
      // 宿主输出通道：平台错误码与文案原样留痕（面板与 health 之外的第三条
      // 留痕路径 —— 排查时不用翻面板）。
      this.log(
        `QQ 任务 ${shortTaskId(task.taskId)} 结果未能送达 QQ` +
          (failureReason ? `：${failureReason}` : ""),
      );
      this.notify(
        this.translate("QQ 任务 {0} {1}", shortTaskId(task.taskId), this.translate(QQ_RESULT_UNDELIVERED)),
      );
    }
    return patched;
  }

  /**
   * 结果正文的分片：单片长度不得超过该档位的单条预算。
   *
   * `chunkQqText` 已经按保守上限（{@link QQ_CHUNK_MAX_CHARS} 码点 /
   * {@link QQ_CHUNK_MAX_BYTES} 字节）切过片，正常情况下这里不会触发；它是
   * 一道**兜底**：万一上限被放宽到超过平台真实长度，整片会被按「太长」拒收
   * 而毫无兜底地丢掉。这里先压到档位预算再发。压缩长度沿用现有档位约定
   * （standard 档摘要预算 1200 字符），**不改**既有分片语义。
   */
  private buildDeliveryChunks(text: string, profile: QqDetailProfile): string[] {
    const chunks = chunkQqText(text, profile.chunkChars);
    const budget = Math.max(1, profile.chunkChars);
    return chunks.map((chunk) =>
      Array.from(chunk).length > budget ? compressQqChunk(chunk, profile) : chunk,
    );
  }

  /**
   * 宿主重启造成的中断也要有回包：QQ 那侧不能只剩一条「已受理」。
   * 失败同样记录 `deliveryError` 并本地提示。
   */
  private async deliverInterruption(
    task: QqTask,
    options: { neverRan?: boolean } = {},
  ): Promise<void> {
    const label = taskDisplayTitle(task);
    const text =
      options.neverRan === true
        ? `任务 ${label} 因扩展宿主重启**未执行**（排队消息不会保留），请重新发送。`
        : `任务 ${label} 因扩展宿主重启而中断（未完成）。`;
    // 主动消息：这条通知只在「进程换了一茬」之后发，被动回复的 seq 会从 1
    // 重开，与重启前的已受理回执撞键会被平台静默去重（接口回「成功」但用户
    // 什么都没收到）。因此这一条**不回退**到被动通道 —— 那正是本轮要消灭的
    // 「静默丢弃」；宁可如实报失败。
    const outcome = await this.deliverTaskTextWithRetry(task, text, undefined, {
      plan: "active-only",
    });
    if (outcome.ok) return;
    const reason = outcome.error ? `${QQ_RESULT_UNDELIVERED}：${outcome.error}` : QQ_RESULT_UNDELIVERED;
    const current = this.tasks.get(task.taskId) ?? task;
    await this.persist({ ...current, deliveryError: reason });
    await this.appendEvent("task_result_undelivered", task.taskId, {
      error: reason,
      ...(outcome.error ? { platformError: outcome.error } : {}),
    });
          this.log(`QQ 任务 ${shortTaskId(task.taskId)} 的中断通知未能送达 QQ${outcome.error ? `：${outcome.error}` : ""}`);
          this.notify(this.translate("QQ 任务 {0} 的中断通知未能送达 QQ", shortTaskId(task.taskId)));  }
}
