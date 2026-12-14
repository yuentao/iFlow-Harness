/**
 * Super Agent — 主会话派发的子会话模型、状态机与委派指令协议（纯逻辑）。
 *
 * 设计取自三份参考资料的共同骨架，但按本项目的硬约束做了裁剪：
 *  - Orca：worktree 一等公民 + `worker_done` 幂等护栏（终态不可回退）+ 保留分支审查。
 *  - dsh-superagent：Report 五态 + 结构化 `human_action` + 「内部进展不打扰主会话」。
 *  - DeepSeek：Router 只分派不执行。
 *
 * 与参考实现的关键差异（诚实边界）：CLI 内核的 agent→client 方法表是固定集合
 * （`fs/read_text_file`、`fs/write_text_file`、`session/request_permission`、
 * `_iflow/user/questions`、`_iflow/plan/exit`），新增一个「向宿主开子会话」的原生
 * 工具必须改 vendored fork 的 bundle（锚点重生成、vendor 重打包）。本模块因此
 * 走**宿主侧委派指令协议**：主 Agent 在回复里输出一个 `super-agent` 代码块，宿主
 * 流式扫描并派发。子会话因此**没有**内核级的 report 工具 —— 它的 Report 由宿主
 * 观察到的生命周期事件推导（完成 / 失败 / 待应答 / 中断）。
 */

import type { UserQuestion } from "../src/acp/protocol.js";
import { isTerminalSuperStatus, type SuperStatus } from "./super-status.js";

// 终态词表、别名归一化与判定的单一真源在 shared/super-status.ts；此处 re-export
// 保持既有 import 路径与函数签名不变（入参从 SuperStatus 放宽为 string，所有
// 原调用点仍合法）。
export { isTerminalSuperStatus, type SuperStatus };

/** 同时运行的子会话数量默认值（设置项 `iflow.superAgent.maxConcurrent`）。 */
export const DEFAULT_MAX_CONCURRENT_SUPER_SESSIONS = 5;
/** 可调范围下限：至少允许一个子会话，0 会把池子彻底卡死。 */
export const MIN_CONCURRENT_SUPER_SESSIONS = 1;
/** 可调范围上限：再多孩子会话同时跑会把本机与网关一起压垮。 */
export const MAX_CONCURRENT_SUPER_SESSIONS = 20;

/**
 * 把任意来源的并发上限收敛成合法值。
 *
 * 设置可能来自面板输入、手改 settings.json 或旧版本残留：非有限数
 * （NaN / Infinity / 字符串等运行时脏值）回落到默认 5，其余截断取整后
 * 夹到 1..20 —— 「超出上限的派发进 FIFO 排队（不拒绝）」这个语义要求上限
 * 恒为正整数，0 或 Infinity 都会让它失真。
 */
export function clampMaxConcurrentSuperSessions(value: number): number {
  if (!Number.isFinite(value)) return DEFAULT_MAX_CONCURRENT_SUPER_SESSIONS;
  return Math.min(
    MAX_CONCURRENT_SUPER_SESSIONS,
    Math.max(MIN_CONCURRENT_SUPER_SESSIONS, Math.trunc(value)),
  );
}

/**
 * 子会话的**总尝试次数上限**（含首次执行），对应设置项
 * `iflow.superAgent.maxAttempts`。
 *
 * **缺省值必须与 `package.json` 声明的默认值一致（2）**：声明与运行时一旦
 * 漂移，设置就成了「空设置」（声明了却不生效，见陷阱 #14），而每一次多跑
 * 的一轮都是一整个子会话会话的全部 token。
 *
 * 语义：`1` = 不再重试（失败即终局）；`2` = 首次 + 最多一次重试；`N` = 总共
 * 最多 N 次。所有重试 / 重派路径（手动 retry、批量 retryWave / retryFailed、
 * retryable 失败的自动重试）都必须读这同一个上限 —— 路径之间各读各的默认值，
 * 就会出现「自动重试认为已到上限、手动重试认为还没到」的分裂，同一个任务被
 * 重复执行。
 */
export const DEFAULT_SUPER_MAX_ATTEMPTS = 2;
/** 下限：至少允许首次执行一次（0 会让子会话连跑都跑不了）。 */
export const MIN_SUPER_MAX_ATTEMPTS = 1;
/** 上限：再多就是放任同一个任务无限重跑，token 无底洞。 */
export const MAX_SUPER_MAX_ATTEMPTS = 5;

/**
 * 把任意来源的尝试上限收敛成合法值。
 *
 * 与并发上限同一纪律：非有限数（NaN / Infinity / 运行时脏值）回落到缺省 2，
 * 其余截断取整后夹到 1..5。`0` / 负数会被夹到 1 —— 即「不重试」，绝不会
 * 因为脏值把上限算成 0 而让子会话第一次执行就被判「已达上限」。
 */
export function clampSuperMaxAttempts(value: number): number {
  if (!Number.isFinite(value)) return DEFAULT_SUPER_MAX_ATTEMPTS;
  return Math.min(
    MAX_SUPER_MAX_ATTEMPTS,
    Math.max(MIN_SUPER_MAX_ATTEMPTS, Math.trunc(value)),
  );
}

/** 磁盘上最多保留多少个已结束子会话的工作目录（设置项 `iflow.superAgent.maxWorktrees`）。 */
export const DEFAULT_MAX_SUPER_WORKTREES = 10;
/** 可调范围上限：再多就是放任磁盘堆目录了。 */
export const MAX_SUPER_WORKTREES = 100;

/**
 * 把任意来源的保留上限收敛成合法值。
 *
 * `0` 是**合法值**，语义是「不限制」（与并发上限不同：那里 0 会把池子卡死，
 * 这里 0 恰好表示「永不按数量回收」）。非有限数（NaN / Infinity / 运行时
 * 脏值）回落到默认 10，其余截断取整后夹到 0..100。
 */
export function clampMaxSuperWorktrees(value: number): number {
  if (!Number.isFinite(value)) return DEFAULT_MAX_SUPER_WORKTREES;
  return Math.min(MAX_SUPER_WORKTREES, Math.max(0, Math.trunc(value)));
}

// ---------------------------------------------------------------------------
// 状态（单一真源见 shared/super-status.ts，本文件顶部 re-export）
// ---------------------------------------------------------------------------

// `SuperStatus` / `TERMINAL_STATUSES` / `isTerminalSuperStatus` 原在此处定义，
// 现统一收敛到 `shared/super-status.ts`：QQ 归档清理与状态机若各存一份词表，
// 新增状态时漏改一处就会让子会话整条挂到兜底超时都不收尾。原 import 路径
// （`../shared/super-agent.js`）与判定语义保持不变。

/**
 * 是否还有**非终态**子会话（准备中 / 运行中 / 等你处理）。
 *
 * 派生值（纯函数）：调用方（webview 顶栏）用它锁住「切会话 / 切模型 / 切 API
 * 配置」—— 在跑的子会话用错凭据或让汇报落到已被替换的会话，比 mid-turn 切换
 * 更隐蔽。
 *
 * 之所以放在 shared 层而不是让每个调用点各写一遍 `.some(...)`：顶栏的 selector
 * 会在**每次 store 更新**时求值（流式期间 12.5 次/秒），内联遍历等于每秒把
 * 整张子会话表扫一遍；这里给出唯一口径，调用方只订阅列表引用、再用 useMemo
 * 派生这个布尔值。
 */
export function hasActiveSuperSession(sessions: readonly SuperSessionUi[] | undefined): boolean {
  if (!sessions || sessions.length === 0) return false;
  return sessions.some((session) => !isTerminalSuperStatus(session.status));
}

/**
 * 看板可见性口径（宿主 `SuperAgentManager.list()` 与 webview 看板共用）：
 * 终态子会话（完成 / 失败 / 已中断）只在其归属主会话下出现；非终态子会话
 * （准备中 / 运行中 / 等你回答）对所有会话可见 —— 它们是仍在跑的进程，
 * 用户必须能在任何会话里随时中断，藏起来等于放任进程失控。
 *
 * `mainSessionId === undefined` 表示「无主会话上下文的汇总」调用（忙碌态判定、
 * 汇报缓冲等），保持旧语义返回全部 live 记录；显式传 null 表示当前还没有
 * 主会话，此时带归属的终态一律不显示。
 *
 * 两边共用同一口径，避免一边按会话过滤、另一边按全量，导致徽标 / 列表 /
 * 工作目录三处计数漂移。
 */
export function superSessionVisibleInMain(
  session: SuperSessionUi,
  mainSessionId: string | null | undefined,
): boolean {
  if (mainSessionId === undefined) return true;
  if (!isTerminalSuperStatus(session.status)) return true;
  const owner = session.mainSessionId;
  return !owner || owner === mainSessionId;
}

// ---------------------------------------------------------------------------
// 汇报（抄 dsh 的 Report 五态）
// ---------------------------------------------------------------------------

export type SuperReportState =
  /** 内部进展 —— 只更新看板，不打扰主会话。 */
  | "progress"
  /** 完成，产出可用。 */
  | "ready"
  /** 卡住，需要人行动。 */
  | "blocked"
  /** 失败。 */
  | "failed"
  /** 放弃。 */
  | "dropped";

export interface SuperReport {
  state: SuperReportState;
  /** 一句话摘要：做了什么 / 发现了什么 / 还剩什么。 */
  summary: string;
  at: number;
  /**
   * 结构化的「需要人行动」描述（dsh 的 `human_action`）。刻意与 `summary` 分开：
   * 「是否在等人」必须是结构化事实，不能从自由文本里推断。
   */
  humanAction?: string;
}

/**
 * 子会话收尾交付的**结构化交接**（机器可读）。
 *
 * 子会话按任务书契约在最终回复里输出一个 `super-handoff` fenced JSON 块，宿主用
 * {@link parseSuperHandoff} 容错解析后挂在会话上（`SuperSessionUi.handoff`）。主会话
 * 的汇报提示词据此把事实转述给其他子会话 —— 这是「子 ↔ 子」之间唯一可传递的
 * 结构化事实通道（子会话彼此看不到对方的工作区）。
 *
 * 字段全部可选：缺省 = 该子会话没有报告这一类事实。数组元素是字符串。
 */
export interface SuperHandoff {
  summary?: string;
  artifacts?: string[];
  openItems?: string[];
  decisions?: string[];
}

// ---------------------------------------------------------------------------
// 待应答
// ---------------------------------------------------------------------------

export type SuperPendingKind = "question";

/**
 * 子会话正在等用户回答的一个问题。
 *
 * 子会话的**审批不产生待办**：子会话始终跑在免确认模式（`yolo`），
 * `session/request_permission` 与 `_iflow/plan/exit` 都由宿主直接放行
 * （见 `src/panel/super-agent.ts` 的 `callbacksFor`）。只有 `_iflow/user/questions`
 * 是真正的信息缺口 —— 那是只有人才能回答的，落到这里由看板就地作答，不弹到
 * 主会话（主会话的 pending 槽位是单数，多子会话并发会互相覆盖）。
 */
export interface SuperPending {
  kind: SuperPendingKind;
  /** 宿主侧请求 id：应答按它路由回该子会话挂起的请求。 */
  requestId: string;
  questions: UserQuestion[];
  /** 自动按「未回答」继续的绝对截止时间（epoch ms），看板渲染倒计时。 */
  deadline: number;
  /**
   * 应答窗口总时长（ms）—— 倒计时比例的分母。
   *
   * 必须由宿主按真实的超时常量写入：看板自己猜一个窗口（例如「5 分钟」）
   * 只会和宿主实际的超时脱钩，用户看到的倒计时与「什么时候真的按未回答继续」
   * 对不上。宿主常量见 `src/panel/super-agent.ts` 的 `SUPER_PENDING_TIMEOUT_MS`。
   */
  timeoutMs: number;
}

// ---------------------------------------------------------------------------
// 隔离
// ---------------------------------------------------------------------------

export type SuperIsolationKind =
  /** 真 git worktree：分支独立，文件互不干扰。 */
  | "git_worktree"
  /** 非 git 仓库的降级方案：只是一个独立空目录，没有版本隔离。 */
  | "directory"
  /**
   * 主仓工作区：没有 worktree 隔离，子会话直接在主仓根目录里干活。
   *
   * 合并子会话必须落在这一档：合并只能在目标分支所在的工作区发生 ——
   * 在子会话自己的 worktree 里 merge 并不会把改动并进主仓当前分支。
   * 代价是没有版本隔离（同一个工作区同时只能有一个这种子会话在跑），
   * 所以它的任务书必须把边界写死。
   */
  | "repo";

export interface SuperIsolation {
  kind: SuperIsolationKind;
  /**
   * 子会话的工作目录（worktree 路径、独立目录，或主仓根）。
   *
   * `repo` 这一档的 path 是主仓根：它不是隔离产物，清理时不能删。
   */
  path: string;
  /** git 分支名（仅 worktree；`repo` 档没有自己的分支）。 */
  branch?: string;
  /** worktree 的起点 ref（仅 worktree）。 */
  baseRef?: string;
  /**
   * worktree 与本地分支已随合并成功清理；`path` 仅用于追溯，磁盘上已不存在。
   *
   * 记录（分支名 / 路径 / 集成结果）刻意保留：看板要能说清「改动去了哪里」，
   * 而重复清理必须幂等 —— 看到这个标记就跳过磁盘操作，不能拿一条已经不存在的
   * 路径去删。
   */
  released?: boolean;
  /**
   * 工作目录已回收，**本地分支仍保留**。
   *
   * 与 `released` 的区别：`released` 表示「目录与分支都已清理」（合并成功 /
   * 没有产生任何提交）；`recycled` 只表示目录被删了 —— 分支上有未合并的提交，
   * 刻意留下待审（Orca 的 “Review N Branches”）。看板据此区分「改动还在分支上」
   * 与「什么都没有了」。
   */
  recycled?: boolean;
  /**
   * 完全信任模式（iflow.superAgent.fullTrust）标记：复用 `repo` 档（主仓工作区、
   * 无 worktree），但与合并子会话的「不许自己提交/不许 push」契约相反 —— 它
   * 允许在主仓 push / 开 PR / 合并。缺省即 false，旧记录与合并子会话不带此键，
   * 因此所有既有判断路径逐字节不变。
   */
  fullTrust?: boolean;
  /** 隔离强度的诚实说明（降级时必填）—— 面向用户（中文），只出现在看板气泡里。 */
  note?: string;
  /**
   * 降级原因（面向模型，英文）—— 进子会话的委派提示词。
   *
   * 与 note 分开：`note` 是给用户看的中文说明，`degradeReason` 是模型读到的
   * 事实（worktree 创建失败的 git 真实报错、非 git 仓库等）。委派提示词整体是
   * 英文的（子会话跑的是同一份英文系统提示），所以这里不能塞中文 note。
   */
  degradeReason?: string;
}

/**
 * 隔离种类的看板标签（如实说明隔离强度，不伪造分支）。
 *
 * 「repo」档必须说成「直接在主工作区（无隔离）」：这类子会话跑在主仓工作区里，
 * 没有自己的分支 —— 显示一个不存在的分支名，看板上就会指向一个谁也找不到的
 * 分支。worktree 档的分支名由看板单独显示，这里只说隔离方式。
 */
export function superIsolationLabel(isolation: SuperIsolation): string {
  if (isolation.fullTrust) return "完全信任（主仓工作区）";
  switch (isolation.kind) {
    case "git_worktree":
      return "独立工作目录";
    case "directory":
      return "只隔离了目录";
    case "repo":
      return "直接在主工作区（无隔离）";
  }
}

/**
 * 隔离种类的英文短标签 —— {@link superIsolationLabel} 的模型面向孪生版本。
 *
 * 中文标签留在原处：它渲染在看板上（中文是源语言）。而宿主发给模型的提示词
 * （看板摘要 / 汇报 / 合并任务书）是英文的 —— 子会话跑的是同一份英文系统提示，
 * 中途翻语言会让模型读着别扭，所以提示词这条路另有一份措辞。
 */
function superIsolationLabelEn(isolation: SuperIsolation): string {
  if (isolation.fullTrust) return "main repository workspace (full trust, no isolation)";
  switch (isolation.kind) {
    case "git_worktree":
      return "isolated git worktree";
    case "directory":
      return "directory isolation only";
    case "repo":
      return "main repository workspace (no isolation)";
  }
}

/**
 * 落盘 / 恢复前的隔离信息归一。
 *
 * 「repo」档没有自己的分支（它跑在主仓当前分支上）：归档里若带上了分支名
 * （手改过的记录、旧版本残留），一律丢掉 —— 看板上显示一个并不存在的分支，
 * 比什么都不显示更糟。
 */
function normalizeIsolation(isolation: SuperIsolation): SuperIsolation {
  if (isolation.kind !== "repo") return isolation;
  const normalized: SuperIsolation = { kind: "repo", path: isolation.path };
  if (isolation.fullTrust) normalized.fullTrust = true;
  if (isolation.note) normalized.note = isolation.note;
  if (isolation.degradeReason) normalized.degradeReason = isolation.degradeReason;
  return normalized;
}

// ---------------------------------------------------------------------------
// 集成（把子会话的改动带回主工作区）
// ---------------------------------------------------------------------------

/** 子会话完成后如何把它的分支带回主工作区（对应 `iflow.superAgent.integration`）。 */
export type SuperIntegrationMode = "merge" | "pr" | "manual";

export type SuperIntegrationState =
  /** 已自动合并到主工作区的当前分支。 */
  | "merged"
  /** 自动合并冲突 —— 已 `merge --abort` 撤销，仓库没有被留在冲突态。 */
  | "conflict"
  /** 已推送分支并用 gh 创建 PR。 */
  | "pr_created"
  /** 集成失败（推送失败 / gh 不可用等），分支保留。 */
  | "failed"
  /** 有改动但主工作区不满足自动合并条件（工作区脏 / 冲突 / git 拒绝），分支仍保留，需要人看一眼。 */
  | "skipped"
  /**
   * 子会话没有产生任何提交 —— 本来就没有东西可合并。
   *
   * 不是失败，也不需要人动手：既不该像 `skipped` 那样一直挂在看板上等人，
   * 也不该派合并子会话。
   */
  | "not_needed";

export interface SuperIntegration {
  mode: SuperIntegrationMode;
  state: SuperIntegrationState;
  /** 人话说明（skipped / failed / conflict 时必填）。 */
  detail?: string;
  /** PR 地址（pr_created 时）。 */
  url?: string;
  /** 这一条是否需要用户动手（合并冲突 / 工作区脏导致跳过 / 集成失败）。 */
  needsAction?: boolean;
  at: number;
}

/**
 * 记录集成结果。
 *
 * 刻意**不经过状态机**：这是对已结束会话的元数据补记，不是状态迁移；
 * 走 `applySuperEvent` 会被终态粘性直接丢弃。
 */
export function withIntegration(
  session: SuperSessionUi,
  integration: SuperIntegration,
): SuperSessionUi {
  return { ...session, integration, updatedAt: integration.at };
}

/**
 * 记录子会话的 token 用量。
 *
 * 与 `withIntegration` 同理：这是对已结束会话的元数据补记，不经过状态机 ——
 * 走 `applySuperEvent` 会被终态粘性直接丢弃，而用量恰恰是在终态之后才结算的。
 */
export function withUsage(
  session: SuperSessionUi,
  tokens: SuperTokenUsage,
  at: number,
): SuperSessionUi {
  return { ...session, tokens, updatedAt: at };
}

/** 集成结果的中文短标签（看板与主会话汇报共用，避免两处措辞漂移）。 */
export function superIntegrationLabel(integration: SuperIntegration): string {
  switch (integration.state) {
    case "merged":
      return "已自动合并";
    case "conflict":
      return "合并冲突";
    case "pr_created":
      return "PR 已创建";
    case "failed":
      return "自动处理失败";
    case "skipped":
      return "未自动合并";
    case "not_needed":
      return "无需合并";
  }
}

/**
 * 集成结果的英文短标签 —— {@link superIntegrationLabel} 的模型面向孪生版本。
 *
 * 措辞与 `prompts/system-prompt.md` 的看板词表对齐（merged automatically /
 * merge conflict / skipped / no merge needed），模型据此判断「分支被保留」
 * 还是「已经合进去了」还是「本来就没有东西可合并」。
 */
function superIntegrationLabelEn(integration: SuperIntegration): string {
  switch (integration.state) {
    case "merged":
      return "merged automatically";
    case "conflict":
      return "merge conflict";
    case "pr_created":
      return "PR created";
    case "failed":
      return "integration failed";
    case "skipped":
      return "not merged automatically";
    case "not_needed":
      return "no merge needed";
  }
}

// ---------------------------------------------------------------------------
// Token 用量
// ---------------------------------------------------------------------------

/**
 * 子会话的 token 开销。
 *
 * 口径与主会话一致（见 `TurnUsageReport` / `SessionUsageUi`）：CLI 的
 * acp-usage-report Mod 只上报**末次请求**的输入，因此 `input` 是那一轮的
 * 上下文（权威），`output` 是宿主从子会话流式文本估算的全轮输出（含思考
 * 文本，保守地取 `completionTokens` 与文本估算的较大值）。多轮工具循环的
 * 输入总量 wire 不带，所以这是「可解释的下界」，不是账单级精确值。
 */
export interface SuperTokenUsage {
  input: number;
  output: number;
  /** 末次请求命中缓存的输入 token（已包含在 `input` 里）。 */
  cachedRead?: number;
  /** 按 `iflow.costTable` / 内置单价估算的美元成本；null = 该模型无单价。 */
  estimatedCost?: number | null;
  /** true = `input` 来自内核上报；false = 宿主按任务提示估算。 */
  authoritative?: boolean;
}

/** 所有子会话的合计开销（看板汇总）。`estimatedCost` 只有在每个产生了用量
 * 的子会话都能算出成本时才给数值 —— 混入无单价模型时宁可不显示，也不给一个
 * 偏小的总数。 */
export function sumSuperUsage(sessions: readonly SuperSessionUi[]): {
  input: number;
  output: number;
  estimatedCost: number | null;
} {
  let input = 0;
  let output = 0;
  let cost = 0;
  let costComplete = true;
  let anyUsage = false;
  for (const session of sessions) {
    const usage = session.tokens;
    if (!usage) continue;
    anyUsage = true;
    input += usage.input;
    output += usage.output;
    if (typeof usage.estimatedCost === "number") cost += usage.estimatedCost;
    else costComplete = false;
  }
  return {
    input,
    output,
    estimatedCost: anyUsage && costComplete ? cost : null,
  };
}

// ---------------------------------------------------------------------------
// 子会话
// ---------------------------------------------------------------------------

/**
 * 子会话自己创建的 todolist 条目 —— 看板时间轴节点的唯一数据来源。
 *
 * Wire 来源（probed, CLI 0.5.19）：`todo_write` 的 `rawInput.todos` 被镜像成
 * `plan` session/update 的 `entries`，且每次推的是**全量快照**，所以宿主侧
 * 只做「直接替换」，绝不追加 / 合并。字段与 `PlanEntry`（protocol.ts）对齐。
 */
export interface SuperTodoUi {
  content: string;
  status: "pending" | "in_progress" | "completed";
  priority?: "high" | "medium" | "low";
}

/** 快照膨胀护栏：条目数与单条文本都有上限（看板一行放不下、快照还要落盘）。 */
export const SUPER_TODOS_MAX_ITEMS = 20;
export const SUPER_TODO_MAX_CHARS = 200;

/**
 * 把不可信的 `plan` entries 收敛成干净的 todolist。
 *
 * 这是 wire 边界：内核 / 旧归档 / 手改过的记录都可能带脏值。空数组是合法
 * 结果（等价于「这个子会话没有 todolist」，时间轴会降级回阶段节点）。
 */
export function normalizeSuperTodos(entries: unknown): SuperTodoUi[] {
  if (!Array.isArray(entries)) return [];
  const out: SuperTodoUi[] = [];
  for (const entry of entries) {
    if (out.length >= SUPER_TODOS_MAX_ITEMS) break;
    if (!entry || typeof entry !== "object") continue;
    const raw = entry as { content?: unknown; status?: unknown; priority?: unknown };
    const content =
      raw.content === undefined || raw.content === null ? "" : String(raw.content).trim();
    if (!content) continue;
    const todo: SuperTodoUi = {
      content:
        content.length > SUPER_TODO_MAX_CHARS
          ? `${content.slice(0, SUPER_TODO_MAX_CHARS - 1)}…`
          : content,
      status:
        raw.status === "completed" || raw.status === "in_progress" ? raw.status : "pending",
    };
    if (raw.priority === "high" || raw.priority === "medium" || raw.priority === "low") {
      todo.priority = raw.priority;
    }
    out.push(todo);
  }
  return out;
}

/** 恢复历史记录时把残留的 `in_progress` 如实降为 `pending`（进程已死，不能冒充运行中）。 */
function normalizeRestoredTodos(todos: SuperTodoUi[] | undefined): SuperTodoUi[] | undefined {
  if (!todos) return undefined;
  return normalizeSuperTodos(todos).map((todo) =>
    todo.status === "in_progress" ? { ...todo, status: "pending" as const } : todo,
  );
}

/**
 * 谁中断了这个子会话。三类是刻意区分的：用户（看板上主动喊停）、智能体
 * （主会话动作 / QQ 远程任务触发）、系统（宿主生命周期收口：面板关闭、会话
 * 删除、护栏拦截、内核回合取消、重启恢复归一）。看板在「已中断」标题旁据此
 * 标注，避免把「系统杀掉的」误读成「用户喊停的」。
 */
export type SuperInterruptSource = "user" | "agent" | "system";

/**
 * 非终态归档恢复到 `cancelled` 时的**归一原因**。
 *
 * 此前恢复逻辑把「准备中 / 运行中 / 等你处理」一律归一成 `cancelled` +
 * `interruptedBy: "system"`，于是「用户喊停」「宿主重启时还在跑」「宿主主动
 * 收口」三种情况在看板上长得一模一样 —— 明明是重启打断的，却读成用户停的。
 * 这个字段把归一的原因如实记下来，与已有的 `interruptedBy`（**谁**中断的）
 * 正交：`interruptedBy` 答「谁」，本字段答「为什么是 cancelled」。
 *
 * - `"recorded"`：归档里已经带着明确的 `interruptedBy`（用户 / 智能体 / 宿主
 *   主动收口），按原来源标注，绝不二次判定成系统；
 * - `"restart"`：归档时子会话还在跑、没有中断来源 —— 进程随宿主退出，由重启
 *   恢复归一为 `cancelled`，`interruptedBy` 定为 `"system"`。
 *
 * 只有被归一过的（即从非终态归档恢复出来的 cancelled 会话）才有这个值；
 * 原生终态（用户主动取消 / 跑完 / 失败）不带，据此可与「用户喊停」区分。
 */
export type SuperRestoreReason = "recorded" | "restart";

export interface SuperSessionUi {
  id: string;
  /** 人类可读标题（模型给的或用户给的）。 */
  title: string;
  /** 交给子会话的完整任务说明（自包含 —— 子会话看不到主会话的上下文）。 */
  task: string;
  status: SuperStatus;
  /**
   * True while the request waits for a free concurrency slot. The record
   * exists from the moment the delegation is parsed, so the board can show
   * it as 「排队中」 instead of pretending it started.
   */
  queued?: boolean;
  /** 执行次数（1 = 首次）。意外中断后重试会 +1 —— 看板据此显示「第 N 次」。 */
  attempts?: number;
  isolation: SuperIsolation;
  /** 子会话的 ACP sessionId。 */
  cliSessionId?: string;
  /** 子会话实际使用的模型 id（null/缺省 = 沿用 CLI 默认）。 */
  model?: string;
  /**
   * 子会话实际使用的 API Profile 名（null/缺省 = 沿用主链路活动 Profile）。
   *
   * 与 {@link SuperSessionUi.model} 成对：两者一起说明「这个子会话跑在哪个
   * 网关 + 哪个模型上」。取自派发时解析出的超流体链路配置（见
   * `shared/super-profile.ts`），已运行子会话保持 spawn 时快照。
   */
  profileId?: string;
  /**
   * 实时进度：子会话助手文本的**尾部**快照（宿主节流写入，最长
   * `SUPER_PROGRESS_MAX_CHARS`）。只用于看板的「进度详情」，不是完整转录。
   */
  progress?: string;
  createdAt: number;
  updatedAt: number;
  startedAt?: number;
  endedAt?: number;
  /** 最近一次汇报摘要。 */
  summary?: string;
  /**
   * 从子会话最终回复的 `super-handoff` fenced 块解析出的结构化交接。
   * 缺省 = 子会话没有输出合法交接块（旧会话 / 未遵循契约都走这一支）。
   */
  handoff?: SuperHandoff;
  /** 失败原因。 */
  error?: string;
  /** 中断来源（仅 `status === "cancelled"` 有意义）：看板在标题旁据此标注「由谁中断」。 */
  interruptedBy?: SuperInterruptSource;
  /**
   * 非终态归档恢复时被归一为 `cancelled` 的**原状态**（如 `running` /
   * `awaiting_input` / `preparing`）。只有恢复出来的会话可能有；新派发的
   * 会话不带。看板据此如实说「上次运行到『执行中』时被重启打断」。
   */
  restoredFromStatus?: SuperStatus;
  /** 归一原因（与 `restoredFromStatus` 成对出现，见 {@link SuperRestoreReason}）。 */
  restoreReason?: SuperRestoreReason;
  /** 正在等待的应答。 */
  pending?: SuperPending;
  /** 子会话的 token 开销（回合结束后结算，见 SuperTokenUsage）。 */
  tokens?: SuperTokenUsage;
  /** 完成后把分支带回主工作区的结果（自动合并 / PR 流程写入）。 */
  integration?: SuperIntegration;
  /** 汇报历史（审计用，按时间升序）。 */
  reports: SuperReport[];
  /**
   * 子会话自己创建的 todolist 全量快照（看板时间轴的节点来源）。
   * 由 `plan` session/update 写入；缺省 = 还没建 todo，时间轴降级回阶段节点。
   */
  todos?: SuperTodoUi[];
  /**
   * 派发这个子会话的**主会话** id。
   *
   * 子会话是主会话的产物，两者必须成对：主会话 A 派发的子会话在主会话 B
   * 的看板上出现是错的（分支、汇报、重试都归 A 所有）。宿主落盘时按它分文件，
   * 恢复主会话时按它取回 —— 这条字段就是「恢复历史会话时子会话被正确恢复」
   * 的归属依据。
   */
  mainSessionId?: string;
  /**
   * true = 这条记录是从磁盘恢复出来的历史子会话。
   *
   * 扩展重启后子会话的 CLI 进程已经随宿主一起没了 —— 它只剩「分支与工作目录
   * 还在」这一件事实。恢复出来的记录必须如实标成历史：不能再重试（没有进程
   * 可重启），但仍然可以清理工作目录 / 让智能体合并分支（分支确实还在 git 里）。
   */
  restored?: boolean;
  /**
   * 运行组 id —— **一次委派块 = 一个运行组**。
   *
   * 同一次委派里派出来的所有子会话共用一个 runId；跨块重试 / 批量重试靠它
   * 圈定范围（「重试这一波」「重试整组失败任务」都按 runId 过滤）。
   */
  runId?: string;
  /** 所属波次（0 基）。缺省 = 宿主还没排波次。 */
  wave?: number;
  /** 声明的批次号（1 基，来自载荷的 `batch` 字段）。 */
  batch?: number;
  /** 依赖的任务标识（来自载荷的 `dependsOn` 字段）。 */
  dependsOn?: string[];
  /** 最大尝试次数（宿主策略；缺省 = 不限）。 */
  maxAttempts?: number;
  /** 最近一次失败信息（失败分类 + 一句话）。 */
  lastError?: SuperFailureInfo;
  /**
   * 诊断事件（追加式，环形截断）。
   *
   * 诊断**不改变状态机**：终态会话收到 error 事件也只追加诊断，不会被改回
   * 运行中（与 {@link applySuperEvent} 的终态粘性同一条纪律）。
   */
  diagnostics?: SuperDiagnosticEvent[];
  /** 面向人的状态说明（如「上游任务失败，已跳过」）。 */
  statusDetail?: string;
  /**
   * true = 这个子会话由 slash 命令回合（`sendPrompt` 的 prompt 以 `/` 开头）
   * 派发。合并集成时据此跳过「主工作区脏路径重叠」守卫，但先把冲突文件
   * 备份到仓库外（见 src/panel/worktree.ts 的 mergeBranchWithDirtyBackups）。
   * 非 slash 回合派发的任务不带这个字段，行为逐字节不变。
   */
  originSlashCommand?: boolean;
}

// ---------------------------------------------------------------------------
// 状态机
// ---------------------------------------------------------------------------

export type SuperEvent =
  | { type: "started"; cliSessionId: string; at: number }
  | { type: "progress"; summary: string; at: number }
  | { type: "needs_input"; pending: SuperPending; at: number }
  | { type: "input_resolved"; at: number }
  | { type: "report"; report: SuperReport; at: number }
  | { type: "failed"; error: string; at: number }
  | { type: "cancelled"; at: number; source?: SuperInterruptSource };

/** Report 状态 → 子会话状态。 */
function statusForReport(state: SuperReportState): SuperStatus {
  switch (state) {
    case "progress":
      return "running";
    case "ready":
      return "completed";
    case "blocked":
      return "awaiting_input";
    case "failed":
      return "failed";
    case "dropped":
      return "cancelled";
    default: {
      // 穷尽检查：新增 Report 状态而漏改此映射时，编译期即报错。
      const exhaustive: never = state;
      return exhaustive;
    }
  }
}

/**
 * 纯状态机。终态是粘的：终态会话收到任何事件都原样返回（同一引用），因此
 * 「迟到的事件把已完成的子会话改回运行中」这种竞态在类型层面就不可能发生。
 */
export function applySuperEvent(session: SuperSessionUi, event: SuperEvent): SuperSessionUi {
  if (isTerminalSuperStatus(session.status)) return session;

  switch (event.type) {
    case "started":
      if (session.status === "running") return session;
      return {
        ...session,
        status: "running",
        queued: false,
        cliSessionId: event.cliSessionId,
        startedAt: session.startedAt ?? event.at,
        updatedAt: event.at,
      };

    case "progress":
      if (session.status === "awaiting_input") return session;
      return {
        ...session,
        status: "running",
        summary: event.summary,
        updatedAt: event.at,
        reports: [...session.reports, { state: "progress", summary: event.summary, at: event.at }],
      };

    case "needs_input":
      return {
        ...session,
        status: "awaiting_input",
        pending: event.pending,
        updatedAt: event.at,
        reports: [
          ...session.reports,
          {
            state: "blocked",
            summary: describePending(event.pending),
            at: event.at,
            humanAction: describePending(event.pending),
          },
        ],
      };

    case "input_resolved":
      if (session.status !== "awaiting_input") return session;
      return { ...session, status: "running", pending: undefined, updatedAt: event.at };

    case "report": {
      const status = statusForReport(event.report.state);
      const next: SuperSessionUi = {
        ...session,
        status,
        summary: event.report.summary,
        updatedAt: event.at,
        reports: [...session.reports, event.report],
      };
      if (status === "completed" || status === "failed" || status === "cancelled") {
        next.endedAt = event.at;
        // 终态不再等应答：卡死在那里的审批对用户没有意义。
        next.pending = undefined;
      }
      if (status === "awaiting_input") {
        // `awaiting_input` 的契约是 pending 必须非空 —— reportForSession 完全
        // 依赖它推导 blocked 汇报，没有 pending 就返回 null，主会话永远收不到
        // 这条汇报（孤儿态）。report 本身不带结构化 pending，这里据报告合成
        // 一个降级 pending：问题正文取 humanAction（退回 summary），requestId
        // 用 session id + 事件时间保证确定，超时取 5 分钟兜底。
        // 注意：当前宿主只 emit ready、blocked report 生产不可达；真被卡住时
        // 仍走 needs_input（携带可路由回真实 ACP 请求的 pending）。此合成项仅
        // 为守住导出状态机 API 的契约，不伪造任务 / 汇报内容。
        const question = event.report.humanAction ?? event.report.summary;
        next.pending = {
          kind: "question",
          requestId: `${session.id}:report:${event.at}`,
          questions: [{ question, header: "需要人工处理", options: [], multiSelect: false }],
          deadline: event.at + 300_000,
          timeoutMs: 300_000,
        };
      }
      return next;
    }

    case "failed":
      return {
        ...session,
        status: "failed",
        error: event.error,
        endedAt: event.at,
        updatedAt: event.at,
        pending: undefined,
        reports: [...session.reports, { state: "failed", summary: event.error, at: event.at }],
      };

    case "cancelled":
      return {
        ...session,
        status: "cancelled",
        interruptedBy: event.source ?? "system",
        endedAt: event.at,
        updatedAt: event.at,
        pending: undefined,
        reports: [...session.reports, { state: "dropped", summary: "已被中断", at: event.at }],
      };
  }
}

/**
 * 待应答的人话描述（模型面向：只进汇报提示词与看板摘要的说明行）。
 *
 * 问题正文是子会话自己写的，原样透传；只有「没有题目」这个兜底是宿主写的，
 * 所以它是英文 —— 兜底出现在英文提示词里不能夹一句中文。
 */
export function describePending(pending: SuperPending): string {
  return pending.questions[0]?.question ?? "the child session asked a question";
}

// ---------------------------------------------------------------------------
// 重试（意外中断后的补救）
// ---------------------------------------------------------------------------

/**
 * 能否重试。
 *
 * 只有「非正常结束」的子会话可重试：`failed`（提示词报错 / 内核崩溃 /
 * 进程意外退出）与 `cancelled`（用户中断、面板关闭时被终止）。`completed`
 * 是正常终态，重跑它属于「再来一遍」而不是「恢复中断」，不在本能力范围内。
 */
export function canRetrySuperSession(session: SuperSessionUi): boolean {
  return session.status === "failed" || session.status === "cancelled";
}

/**
 * 把终态子会话重置为「准备中」，供重试使用。
 *
 * 刻意保留 `id` / 标题 / 任务说明 / **隔离环境**：worktree 与分支里可能有
 * 中断前留下的未提交改动，管理层会优先复用它（新建一个空 worktree 等于把
 * 那些工作藏起来）。只清掉上一轮的终态残留（错误、摘要、待应答、集成结果、
 * 旧 CLI 会话 id），并把 `attempts` +1。汇报历史保留 —— 审计上能看到
 * 「失败 → 重试 → 完成」的完整轨迹。
 */
export function retrySuperSession(session: SuperSessionUi, at: number): SuperSessionUi {
  const attempt = (session.attempts ?? 1) + 1;
  return {
    ...session,
    status: "preparing",
    queued: true,
    attempts: attempt,
    cliSessionId: undefined,
    startedAt: undefined,
    endedAt: undefined,
    summary: undefined,
    error: undefined,
    pending: undefined,
    integration: undefined,
    updatedAt: at,
    reports: [...session.reports, { state: "progress", summary: `重试中（第 ${attempt} 次）`, at }],
  };
}

// ---------------------------------------------------------------------------
// 诊断事件与失败分类
// ---------------------------------------------------------------------------

/**
 * 诊断事件的类别。
 *
 * 覆盖子会话生命周期的关键节点：派发（spawn）、会话建立（session）、汇报
 * （report）、合并（merge）、重试（retry），以及四类异常（error / timeout /
 * blocked / restore）。诊断是**追加式**的：它不参与状态机，只给看板与事后
 * 排查留痕。
 */
export type SuperDiagnosticKind =
  | "spawn"
  | "session"
  | "report"
  | "merge"
  | "retry"
  | "error"
  | "timeout"
  | "restore"
  | "blocked"
  /** 最近一次可见活动（流式进度帧 / 工具结果 / 状态推进的摘要）。 */
  | "activity"
  /** 一次工具调用（call / update 的状态迁移）。 */
  | "tool_call";

/**
 * `kind === "activity"` 的结构化细节。
 *
 * `message` 仍是一句话说明；这里给看板 / 排查工具机器可读的补充。字段刻意
 * 短小 ——— 它随诊断数组一起进看板快照与归档，不做长文本载体。
 */
export interface SuperActivityDetail {
  /** 活动来源。 */
  source: "assistant" | "tool_result" | "status";
  /** 最近活动的短摘要（落盘侧按单条诊断文本上限裁剪）。 */
  excerpt: string;
  /** 该活动的原始时刻（epoch ms）；可与事件 `at` 不同。 */
  at: number;
}

/**
 * `kind === "tool_call"` 的结构化细节。
 *
 * 一次工具调用在 wire 上会有 call / update 多帧，诊断只记**结论态**一条：
 * `message` 是人话，`toolCallDetail` 给出工具名 / id / 状态 / 摘要。
 */
export interface SuperToolCallDetail {
  /** 工具名（wire 上的 `name`）。 */
  name: string;
  /** 工具调用 id（wire 上的 `toolCallId`；wire 没带时省略）。 */
  toolCallId?: string;
  /** 调用状态。 */
  state: "pending" | "in_progress" | "completed" | "failed";
  /** 参数 / 结果的短摘要（可选）。 */
  excerpt?: string;
}

/** 一条诊断事件。 */
export interface SuperDiagnosticEvent {
  /** 事件发生时刻（epoch ms）。 */
  at: number;
  /** 事件类别。 */
  kind: SuperDiagnosticKind;
  /** 级别。 */
  level: "info" | "warn" | "error";
  /** 一句话（面向人）。 */
  message: string;
  /** 可选补充（自由文本；所有 kind 通用）。 */
  detail?: string;
  /** `kind === "activity"` 时的结构化细节（其它 kind 不应带）。 */
  activityDetail?: SuperActivityDetail;
  /** `kind === "tool_call"` 时的结构化细节（其它 kind 不应带）。 */
  toolCallDetail?: SuperToolCallDetail;
}

/**
 * 失败分类。
 *
 * - `retryable`：可重试（网络抖动 / 内核瞬时错误 / 上游限流）；
 * - `terminal`：终态失败（前提失效，重试也不会变好）；
 * - `blocked`：等人（等提问 / 等审批）；
 * - `interrupted`：被中断（用户喊停 / 面板关闭 / 宿主回收）。
 */
export type SuperFailureKind = "retryable" | "terminal" | "blocked" | "interrupted";

/** 一次失败的结构化描述。 */
export interface SuperFailureInfo {
  /** 失败分类。 */
  kind: SuperFailureKind;
  /** 一句话（面向人）。 */
  message: string;
  /** 发生时刻（epoch ms）。 */
  at: number;
}

/**
 * 单个子会话保留的诊断事件上限（超出时从最早处丢弃）。
 *
 * 诊断是追加式的，长跑任务能把它撑到几百条 —— 不设上限，看板投影与归档
 * 都会跟着膨胀。
 */
export const SUPER_DIAGNOSTICS_MAX_EVENTS = 200;

/**
 * 追加一条诊断事件（纯函数）。
 *
 * **终态粘性**：诊断**不改变会话状态** —— 终态会话收到 error 事件也只追加
 * 诊断，不会被改回运行中。这与 {@link applySuperEvent} 的纪律同源（迟到的
 * 事件不许改写已定的终态），只是这里连 `updatedAt` 之外的状态字段都不碰。
 *
 * 超出 {@link SUPER_DIAGNOSTICS_MAX_EVENTS} 时从**最早处**丢弃（保留最近的
 * 事件 —— 排查时最近的那几条才是关键）。
 */
export function applySuperDiagnostic(
  session: SuperSessionUi,
  event: SuperDiagnosticEvent,
): SuperSessionUi {
  const existing = session.diagnostics ?? [];
  const merged = [...existing, event];
  const diagnostics =
    merged.length > SUPER_DIAGNOSTICS_MAX_EVENTS
      ? merged.slice(merged.length - SUPER_DIAGNOSTICS_MAX_EVENTS)
      : merged;
  return { ...session, diagnostics, updatedAt: Math.max(session.updatedAt, event.at) };
}

/** 失败分类 → 诊断类别 / 级别。 */
function superFailureDiagnostic(
  failure: SuperFailureInfo,
): { kind: SuperDiagnosticKind; level: "info" | "warn" | "error" } {
  switch (failure.kind) {
    case "blocked":
      return { kind: "blocked", level: "warn" };
    case "retryable":
      return { kind: "retry", level: "warn" };
    case "interrupted":
      return { kind: "error", level: "warn" };
    case "terminal":
      return { kind: "error", level: "error" };
  }
}

/**
 * 记一次失败（纯函数）：写入 `lastError` 并追加一条对应诊断。
 *
 * 与 {@link applySuperDiagnostic} 一样**不改变状态机** —— 失败分类是给上层
 * 决定「要不要重试 / 怎么重试」的依据，状态迁移仍由 {@link applySuperEvent}
 * 负责。
 */
export function applySuperFailure(
  session: SuperSessionUi,
  failure: SuperFailureInfo,
): SuperSessionUi {
  const diagnostic = superFailureDiagnostic(failure);
  const next: SuperSessionUi = {
    ...session,
    lastError: failure,
    updatedAt: Math.max(session.updatedAt, failure.at),
  };
  return applySuperDiagnostic(next, {
    at: failure.at,
    kind: diagnostic.kind,
    level: diagnostic.level,
    message: failure.message,
  });
}

/**
 * 失败重试决策（纯函数）：只回答「这一次失败要不要再试一次」。
 *
 * 规则只有一条：`failureKind === "retryable"` **且** `attempts < maxAttempts`。
 * - `terminal`（前提失效，重试不会变好）、`blocked`（等用户回答）、
 *   `interrupted`（用户中断 / 面板关闭）一律不自动重试 —— 阻断类必须等人，
 *   中断类自动重跑等于没听用户的话；
 * - `attempts` 是**已执行次数**（首次 = 1，见 {@link retrySuperSession}），
 *   `maxAttempts` 是允许的总次数上限，等于 / 超过上限即停。
 *
 * 本函数刻意不碰状态机，也不产生副作用：宿主拿到 true 后再调
 * {@link retrySuperSession} 做状态迁移；判定与执行分离，便于上层按波次 / 组
 * 批量决策而不用真的建进程。入参非有限数（如 NaN）时 `<` 比较为 false，
 * 自然退化为「不重试」的保守分支。
 */
export function shouldRetrySuperFailure(
  failureKind: SuperFailureKind,
  attempts: number,
  maxAttempts: number,
): boolean {
  return failureKind === "retryable" && attempts < maxAttempts;
}

// ---------------------------------------------------------------------------
// 归档（重启后恢复子会话）
// ---------------------------------------------------------------------------

/**
 * 终态进度尾快照的字符上限。
 *
 * 实时 `SuperSessionUi.progress` 是高频流式字段，不进归档；只有**终态**才落
 * 一份轻量尾部，让恢复后的看板能看到「它最后停在 what」。2000 字符足够看清
 * 最后一段结论，又不会让一条归档膨胀成转录副本。
 */
export const SUPER_PROGRESS_TAIL_MAX_CHARS = 2000;

/** 终态落盘的轻量进度尾（最后 N 字符 + 快照时刻）。 */
export interface SuperProgressTail {
  /** 进度文本的尾部（最多 {@link SUPER_PROGRESS_TAIL_MAX_CHARS} 字符）。 */
  text: string;
  /** 快照时刻（epoch ms，取会话 `updatedAt`）。 */
  at: number;
}

/**
 * 落盘的子会话记录（重启后恢复看板用）。
 *
 * 只存「重启后仍然成立」的事实：它属于哪个主会话、做了什么、在哪个分支上、
 * 结束状态与汇报历史。**刻意不存**运行期字段 —— `pending`（宿主要回答的提问
 * 随进程一起没了）、实时的 `progress` 流式尾、`cliSessionId`（那个 ACP 会话
 * 已经不存在了）。唯一的例外是终态的 `progressTail`：它是定格的一小段文本，
 * 不是高频流，重启后仍成立。
 */
export interface PersistedSuperSession {
  id: string;
  title: string;
  task: string;
  status: SuperStatus;
  /** 派发它的主会话 id —— 恢复时按它归属。 */
  mainSessionId?: string;
  isolation: SuperIsolation;
  model?: string;
  /** 子会话实际使用的 API Profile 名（与 model 成对，见 SuperSessionUi.profileId）。 */
  profileId?: string;
  attempts?: number;
  createdAt: number;
  updatedAt: number;
  startedAt?: number;
  endedAt?: number;
  summary?: string;
  /** 结构化交接（可选：老归档没有这个字段，读回时保持 undefined）。 */
  handoff?: SuperHandoff;
  error?: string;
  /** 中断来源（status==="cancelled" 时随归档落盘，重启恢复后仍能在标题旁标注）。 */
  interruptedBy?: SuperInterruptSource;
  /** 终态进度尾快照（仅终态写入；实时流式 progress 仍不落盘）。 */
  progressTail?: SuperProgressTail;
  /**
   * 归一前的原状态与原因：非终态归档恢复时如实标注，避免把「重启时还在跑」
   * 误读成「用户喊停」。已归一过的记录再次归档时原样保留（见 SuperRestoreReason）。
   */
  restoredFromStatus?: SuperStatus;
  restoreReason?: SuperRestoreReason;
  tokens?: SuperTokenUsage;
  integration?: SuperIntegration;
  reports: SuperReport[];
  /** 子会话的 todolist 快照（记录性内容，重启后仍要能在时间轴上看到）。 */
  todos?: SuperTodoUi[];
  /**
   * 运行组 id（一次委派块 = 一个运行组）。重启后仍然成立 —— 重启 / 批量重试
   * 靠它圈定范围。
   */
  runId?: string;
  /** 所属波次（0 基）。 */
  wave?: number;
  /** 声明的批次号（1 基）。 */
  batch?: number;
  /** 依赖的任务标识。 */
  dependsOn?: string[];
  /** 最大尝试次数。 */
  maxAttempts?: number;
  /** 最近一次失败信息（失败分类 + 一句话）。 */
  lastError?: SuperFailureInfo;
  /** 诊断事件（追加式；恢复后仍要能看到「当时发生了什么」）。 */
  diagnostics?: SuperDiagnosticEvent[];
  /** 面向人的状态说明。 */
  statusDetail?: string;
  /** 由 slash 命令回合派发（重启恢复后仍要保留这个来源标记）。 */
  originSlashCommand?: boolean;
}

/**
 * 子会话归档的「关键内容」指纹。
 *
 * 归档的写放大主要来自高频事件：看板每变一次（进度帧每秒几次）就整份重写
 * 一次，而进度字段根本不在归档里。宿主用它把变化分成两类：
 *
 *  - 指纹变了 → 有**必须立刻落盘**的变化：子会话集合、终态、改动去向
 *    （集成结果）、归属的主会话。扩展随时可能被重启，这些拖不得；
 *  - 指纹没变 → 只有展示性字段（汇报历史、摘要、更新时间戳）变了，节流写即可。
 *
 * 刻意**不**纳入 `summary` / `reports` / `updatedAt`：它们每次进度帧都在变，
 * 纳入指纹等于节流失效。
 *
 * **纳入**（变了就必须立刻落盘）：状态、归属、隔离环境、集成结果、尝试次数、
 * 波次 / 批次 / 依赖（调度事实，恢复后要重建「谁挡着谁」）、尝试上限、失败分类
 * （`error` 与 `lastError`）、状态说明。终态错误可能只写人类可读的 `error` 而不写
 * `lastError`，两者都纳入才能保证「终态错误一落地就立刻落盘」。依赖按字典序排序
 * 后再拼 —— 依赖是集合语义，顺序不同不算变化。
 *
 * **刻意不纳入** `diagnostics`：它是高频追加的事件流，进指纹会让节流写盘失效
 * （每来一条诊断就整份重写一次归档）。诊断仍会随下一次写落盘，只是不单独触发。
 *
 * 这是**运行时唯一口径**：`src/panel/super-store.ts` 曾有一套本地 v2 指纹
 * （多算了同样的字段），现已删除，宿主只调这里。
 */
export function superArchiveFingerprint(
  archives: { mainSessionId: string; sessions: readonly PersistedSuperSession[] }[],
): string {
  const parts: string[] = [];
  for (const archive of archives) {
    parts.push(`owner:${archive.mainSessionId}`);
    for (const session of archive.sessions) {
      parts.push(
        [
          session.id,
          session.status,
          session.mainSessionId ?? "",
          session.isolation.kind,
          session.isolation.branch ?? "",
          session.integration?.state ?? "",
          session.integration?.needsAction ? "1" : "0",
          session.attempts ?? "",
          session.wave ?? "",
          session.batch ?? "",
          [...(session.dependsOn ?? [])].sort().join(","),
          session.maxAttempts ?? "",
          session.error ?? "",
          session.lastError
            ? `${session.lastError.kind}@${session.lastError.at}:${session.lastError.message}`
            : "",
          session.statusDetail ?? "",
          session.endedAt ?? "",
        ].join("|"),
      );
    }
  }
  return parts.join("\n");
}

/** 活着的子会话 → 落盘记录（剥掉运行期字段）。 */
export function toPersistedSuperSession(session: SuperSessionUi): PersistedSuperSession {
  const tail =
    isTerminalSuperStatus(session.status) && session.progress
      ? {
          text: session.progress.slice(-SUPER_PROGRESS_TAIL_MAX_CHARS),
          at: session.updatedAt,
        }
      : undefined;
  return {
    id: session.id,
    title: session.title,
    task: session.task,
    status: session.status,
    mainSessionId: session.mainSessionId,
    isolation: normalizeIsolation(session.isolation),
    model: session.model,
    profileId: session.profileId,
    attempts: session.attempts,
    createdAt: session.createdAt,
    updatedAt: session.updatedAt,
    startedAt: session.startedAt,
    endedAt: session.endedAt,
    summary: session.summary,
    handoff: session.handoff,
    error: session.error,
    interruptedBy: session.interruptedBy,
    progressTail: tail,
    restoredFromStatus: session.restoredFromStatus,
    restoreReason: session.restoreReason,
    tokens: session.tokens,
    integration: session.integration,
    reports: session.reports,
    todos: session.todos,
    runId: session.runId,
    wave: session.wave,
    batch: session.batch,
    dependsOn: session.dependsOn,
    maxAttempts: session.maxAttempts,
    lastError: session.lastError,
    diagnostics: session.diagnostics,
    statusDetail: session.statusDetail,
    ...(session.originSlashCommand ? { originSlashCommand: true } : {}),
  };
}

/**
 * 恢复时宿主核对过的磁盘事实（纯函数不碰磁盘，事实由调用方传入）。
 *
 * - `worktreePresent`：归档里的隔离目录此刻是否还在磁盘上；
 * - `branchPresent`：归档里的 git 分支此刻是否还存在（省去时按归档自身的
 *   `released` / `recycled` 推断，宿主无需为恢复特意跑一条 git 子进程）。
 *
 * 字段缺省 = 无法确定，此时不做对应校正，保留归档原样。
 */
export interface RestoredIsolationDiskFacts {
  worktreePresent?: boolean;
  branchPresent?: boolean;
}

/**
 * 用磁盘事实校正恢复出来的隔离**展示态**（只改显示，绝不删目录/分支）。
 *
 * 归档记的是「上次运行结束时的状态」，目录 / 分支可能已被外部手工删除，
 * 或上次失败的清理留下半删残迹。原样恢复会让看板对一个磁盘上早就不存在的
 * 目录显示「清理工作目录」（点下去只能报错），或对一个其实还在的目录显示
 * 「已清理」。这里只修正 `released` / `recycled` 两个标记；「孤儿一律不自动
 * 删」的取舍保持不变 —— 要不要处理留给用户在看板上确认。
 *
 * `repo` 档的 path 就是主仓根、不是隔离产物，永不标 released / recycled。
 */
export function reconcileRestoredIsolation(
  isolation: SuperIsolation,
  disk?: RestoredIsolationDiskFacts,
): SuperIsolation {
  if (!disk || disk.worktreePresent === undefined || isolation.kind === "repo") return isolation;

  if (disk.worktreePresent) {
    // 归档说已清理，目录其实还在：撤销过期的 released / recycled。
    if (!isolation.released && !isolation.recycled) return isolation;
    const { released: _released, recycled: _recycled, ...rest } = isolation;
    return rest;
  }

  // 目录已不在磁盘上：不能再显示「待清理」。分支是否还在决定措辞：
  // 分支明确没了 → released（目录+分支都没了）；分支还在或无法确定 →
  // recycled（目录已删、分支保留），保守提示用户去核对分支，绝不谎报
  // 「什么都没有了」而让用户丢掉可能存在的未合并提交。
  const branchPresent =
    disk.branchPresent ??
    (isolation.released ? (isolation.recycled ? true : false) : undefined);
  if (isolation.kind === "directory" || branchPresent === false) {
    return { ...isolation, released: true, recycled: false };
  }
  return { ...isolation, released: true, recycled: true };
}

/**
 * 落盘记录 → 恢复出来的子会话。
 *
 * 恢复必须**如实**：进程已经没了，所以任何非终态（准备中 / 运行中 / 等你
 * 处理）都归一成「已中断」—— 一个永远停在「运行中」的子会话会让主会话的
 * 汇报永远等不到「全部结束」，也会让看板谎报进度。分支与工作目录照旧保留：
 * 它们在磁盘上还在，清理与合并仍然可用。
 *
 * **归一要能区分原因**：`interruptedBy` 答「谁中断的」（归档自带则原样沿用，
 * 缺省才判 `"system"`），新增的 `restoreReason` / `restoredFromStatus` 答
 * 「为什么变成 cancelled」——
 *  - 归档已带 interruptedBy → `restoreReason: "recorded"`（用户喊停 / 智能体
 *    动作 / 宿主主动收口，按归档原样标注）；
 *  - 归档没带且状态非终态 → `restoreReason: "restart"`（进程随宿主退出，
 *    重启恢复归一），`restoredFromStatus` 留下归一前的状态。
 * 终态归档（用户主动取消 / 完成 / 失败）不带这两个字段 —— 据此可与「用户
 * 喊停」区分。老归档缺新字段时两个值由 `record.status` / `record.interruptedBy`
 * 推导，行为与旧版一致（仍是 cancelled + interruptedBy=system），只是多出
 * 可解释的元数据，不改变任何状态语义。
 */
export function fromPersistedSuperSession(
  record: PersistedSuperSession,
  disk?: RestoredIsolationDiskFacts,
): SuperSessionUi {
  const terminal = isTerminalSuperStatus(record.status);
  // 归档已带新字段时原样沿用（含多次重启的连续归档），否则按归档事实推导。
  // 非终态 + 无 interruptedBy = 宿主重启导致进程消失，这是最常见的一种归一。
  const restoredFromStatus = terminal
    ? record.restoredFromStatus
    : (record.restoredFromStatus ?? record.status);
  const restoreReason = terminal
    ? record.restoreReason
    : (record.restoreReason ?? (record.interruptedBy ? "recorded" : "restart"));
  return {
    id: record.id,
    title: record.title,
    task: record.task,
    status: terminal ? record.status : "cancelled",
    mainSessionId: record.mainSessionId,
    restored: true,
    isolation: reconcileRestoredIsolation(normalizeIsolation(record.isolation), disk),
    model: record.model,
    profileId: record.profileId,
    attempts: record.attempts,
    createdAt: record.createdAt,
    updatedAt: record.updatedAt,
    startedAt: record.startedAt,
    endedAt: record.endedAt ?? (terminal ? undefined : record.updatedAt),
    summary: record.summary,
    handoff: record.handoff,
    error: record.error,
    interruptedBy: record.interruptedBy ?? "system",
    progress: record.progressTail?.text,
    ...(restoredFromStatus ? { restoredFromStatus } : {}),
    ...(restoreReason ? { restoreReason } : {}),
    tokens: record.tokens,
    integration: record.integration,
    reports: record.reports,
    todos: normalizeRestoredTodos(record.todos),
    runId: record.runId,
    wave: record.wave,
    batch: record.batch,
    dependsOn: record.dependsOn,
    maxAttempts: record.maxAttempts,
    lastError: record.lastError,
    // 恢复时按上限裁一次：归档是磁盘文件，可能被人手改过，不给它无限膨胀
    // 看板投影的机会。
    diagnostics: normalizeRestoredDiagnostics(record.diagnostics),
    statusDetail: record.statusDetail,
    ...(record.originSlashCommand ? { originSlashCommand: true } : {}),
  };
}

/** 恢复出来的诊断数组：按上限裁剪，保留最近的事件。 */
function normalizeRestoredDiagnostics(
  diagnostics: SuperDiagnosticEvent[] | undefined,
): SuperDiagnosticEvent[] | undefined {
  if (!diagnostics || diagnostics.length === 0) return undefined;
  return diagnostics.length > SUPER_DIAGNOSTICS_MAX_EVENTS
    ? diagnostics.slice(diagnostics.length - SUPER_DIAGNOSTICS_MAX_EVENTS)
    : diagnostics;
}

// ---------------------------------------------------------------------------
// 委派指令协议
// ---------------------------------------------------------------------------

/** 一个子会话任务最多携带的附件数（提示词与复制成本都要有上限）。 */
export const MAX_SUPER_ATTACHMENTS = 10;

/**
 * 随任务交给子会话的一份文件或图片。
 *
 * 子会话看不到主会话的对话，也读不到主工作区与暂存目录，所以附件必须由宿主
 * **复制**到它可见的位置：`path` 是宿主磁盘上的源文件；`data` 是用户粘贴图片
 * 的内联 base64（这类图片从来没有磁盘路径）。两者恰好有一个。
 */
export interface SuperAttachment {
  /** 展示名（默认取路径 basename）。 */
  name: string;
  /** 宿主机上的源文件路径（由宿主复制）。 */
  path?: string;
  /** 内联图片载荷（base64，不含 `data:` 前缀）。 */
  data?: string;
  /** 内联图片的 MIME 类型。 */
  mimeType?: string;
  /**
   * 用户给这张图/这个文件写的说明（多模态方案 C）。
   *
   * 来自 composer 的逐图说明，随任务书附件清单一起交给子会话 —— 用户侧的
   * 意图（「报错弹窗」「修复后界面」）必须能让子会话按顺序对上，而不是只剩
   * 一串文件名。缺失即无说明。
   */
  caption?: string;
}

export interface SuperTaskSpec {
  title: string;
  task: string;
  /** 随任务交给子会话的附件（指令里只允许写路径，内联图片由宿主补）。 */
  attachments?: SuperAttachment[];
  /**
   * 任务级 API Profile 覆盖（**单次任务临时指定**，优先级最高）。
   *
   * 缺省 = 走超流体链路的解析链：`iflow.superAgentProfile` → 主链路活动
   * Profile → 活动凭据（`loadCredentials`） → 内核 `currentApiProfile` /
   * 内核默认。解析规则见 `shared/super-profile.ts` 的 `resolveSuperEndpoint`。
   */
  profileId?: string;
  /**
   * 任务级模型覆盖（**单次任务临时指定**，优先级最高）。
   *
   * 缺省 = 走超流体链路的解析链：`iflow.superAgentModel` → 目标 Profile 的
   * modelName → 主会话当前模型。解析规则见 `shared/super-profile.ts` 的
   * `resolveSuperModel`。
   */
  modelId?: string;
  /**
   * 任务稳定标识（**块内唯一**）。
   *
   * 缺省时用 `title` 充当标识（见 {@link superTaskKey}）。标识是依赖解析的
   * 第一依据：`dependsOn` 先按 `id` 找，找不到再按 `title` 找 —— 这也是
   * title 重复必须报错的原因（两个同 title 的任务会让解析变得有歧义）。
   */
  id?: string;
  /**
   * 依赖的任务标识数组。
   *
   * 只在「依赖模式」下有意义（块内至少一个任务带 `dependsOn`）。每个标识先按
   * `id` 解析，解析不到再按 `title` 解析；解析不到 = **块级错误**（整块拒绝，
   * 不得静默部分派发）。
   */
  dependsOn?: string[];
  /**
   * 声明的批次号（1 基）。
   *
   * 只在「批次模式」下有意义（块内没有任何任务带 `dependsOn`，但至少一个带
   * `batch`）。波次 = batch 值的离散排名（升序压缩成 0..n-1）；没填 batch 的
   * 任务归 wave 0。
   */
  batch?: number;
  /**
   * 宿主注入（模型载荷不可指定）：任务由 slash 命令回合派发。
   * 仅当本轮提交的 prompt 以 `/` 开头时为 true；合并集成据此走
   * 「备份冲突文件后放行」路径。非 slash 回合创建的 spec 不带此字段。
   */
  originSlashCommand?: boolean;
}

// ---------------------------------------------------------------------------
// 任务依赖 / 批次 / 波次（waves）
// ---------------------------------------------------------------------------

/**
 * 委派块的依赖模式。
 *
 * - `flat`：**平铺** —— 没有任何任务声明依赖或批次，全部同波（wave 0）。这是
 *   改造前的唯一形态，行为必须逐字不变。
 * - `dependency`：**依赖模式** —— 至少一个任务带 `dependsOn`。波次 = 最长依赖
 *   路径：无依赖 = wave 0，依赖 wave N 的任务 = wave N+1。
 * - `batch`：**批次模式** —— 没有任何任务带 `dependsOn`，但至少一个带 `batch`。
 *   波次 = batch 值的离散排名（升序压缩成 0..n-1）；没填 batch 的任务归 wave 0。
 *
 * 一个块内只允许一种模式：同时出现 `dependsOn` 与 `batch` = 混合模式 =
 * **块级错误**（整块拒绝，不得静默部分派发）。
 */
export type SuperTaskMode = "flat" | "dependency" | "batch";

/**
 * 字段级诊断的错误码。
 *
 * 枚举值沿用本文件既有的 snake_case 风格（与 `SuperStatus` /
 * `SuperIsolationKind` 一致）。是否阻止派发只看 {@link SuperParseIssue.blockLevel}。
 */
export type SuperParseIssueKind =
  /** 块内同时出现 dependsOn 与 batch（两种模式混用）。 */
  | "mixed_mode"
  /** 同一个任务同时带 dependsOn 与 batch。 */
  | "task_dual_mode"
  /** id 不是字符串。 */
  | "invalid_id"
  /** dependsOn 不是字符串数组。 */
  | "invalid_depends_on"
  /** batch 不是正整数。 */
  | "invalid_batch"
  /** 依赖成环。 */
  | "dependency_cycle"
  /** 依赖引用不存在（诊断里列出未解析的标识）。 */
  | "dependency_missing"
  /** title 重复（title 参与标识解析）。 */
  | "duplicate_title"
  /** id 重复（id 必须块内唯一）。 */
  | "duplicate_id"
  /** 任务缺 task。 */
  | "missing_task"
  /** 任务缺 title。 */
  | "missing_title"
  /** 任务条目不是对象。 */
  | "invalid_entry"
  /** 附件列表非法。 */
  | "invalid_attachments";

/**
 * 一条字段级诊断。
 *
 * 分层只看 `blockLevel`：
 *  - `true` = **块级错误**：整个委派块必须拒绝（不得静默部分派发），宿主把
 *    `message` 回报主会话 / 用户；
 *  - `false` = **条级错误**：只丢这一条任务，其余照派，`message` 记进 issues。
 *
 * `message` 是中文（源语言），与本文件既有 issue 文案同风格；`kind` 给宿主
 * 做分支（不必去解析文案）。
 */
export interface SuperParseIssue {
  /** 机器可读错误码。 */
  kind: SuperParseIssueKind;
  /** 给人看的一句话（中文，源语言）。 */
  message: string;
  /** true = 块级错误（整块拒绝）；false = 条级错误（只丢这一条）。 */
  blockLevel: boolean;
  /** 定位到具体字段（可选），如 `tasks[1].dependsOn`。 */
  path?: string;
}

/** 诊断 → 宿主既有 issue 通道（字符串数组）。 */
export function superParseIssueMessages(issues: readonly SuperParseIssue[]): string[] {
  return issues.map((issue) => issue.message);
}

/**
 * 任务的稳定标识：优先 `id`，缺省用 `title`。
 *
 * `id` 是块内唯一标识；没有 `id` 时 title 兼任标识 —— 这也是 title 重复必须
 * 报错的原因（两个同 title 的任务会让 `dependsOn` 的解析变得有歧义）。
 */
export function superTaskKey(task: { id?: string; title: string }): string {
  const id = typeof task.id === "string" ? task.id.trim() : "";
  return id || task.title.trim();
}

/**
 * 一个委派块的波次计划。
 *
 * `waves` 的下标即波次号（0 基），`taskWave` 是「任务标识 → 波次序号」的
 * 查表（键用 {@link superTaskKey}：有 id 用 id，没有用 title）。
 */
export interface SuperWavePlan {
  /** 块的依赖模式。 */
  mode: SuperTaskMode;
  /** 每个波次内的任务标识列表（按波次顺序）。 */
  waves: string[][];
  /** 任务标识 → 波次序号（0 基）。 */
  taskWave: Record<string, number>;
  /** 字段级诊断（块级错误存在时 waves/taskWave 为空）。 */
  issues: SuperParseIssue[];
}

/**
 * 计算一个委派块的波次计划（纯函数）。
 *
 * 模式判定只看「是否出现」：块内至少一个任务带 `dependsOn` → 依赖模式；
 * 没有任何 `dependsOn` 但至少一个带 `batch` → 批次模式；两者皆无 → 平铺模式
 * （全部 wave 0，行为与改造前完全一致）。依赖模式下「部分任务没有
 * dependsOn」是合法的 —— 它们在 wave 0。
 *
 * 依赖模式的波次 = **最长依赖路径**：无依赖 = 0，依赖 wave N 的任务 = N+1。
 * 批次模式的波次 = batch 值的离散排名（升序压缩 0..n-1），没填 batch 的任务
 * 归 wave 0。
 *
 * 块级错误（混合模式 / 同任务双带 / 依赖成环 / 悬空依赖 / title 重复 /
 * id 重复 / batch 非法）会让 `waves` 与 `taskWave` 为空，并在 `issues` 里给出
 * 可读原因 —— 宿主据此整块拒绝，**不得**部分派发。
 */
export function planSuperWaves(tasks: SuperTaskSpec[]): SuperWavePlan {
  return planSuperWavesInternal(tasks).plan;
}

/**
 * 波次计算的内部实现。
 *
 * `extraTitles` 是「原始标题」旁路表（与 `tasks` 同下标）：parse 阶段的标题
 * 会被 {@link normalizeSuperTitle} 截到 40 字，而模型写进 `dependsOn` 的
 * 往往是**原始**标题 —— 用它兜底，避免「明明有这条任务」却报悬空依赖。
 */
function planSuperWavesInternal(
  tasks: readonly SuperTaskSpec[],
  extraTitles?: readonly string[],
): { plan: SuperWavePlan; canonicalTasks: SuperTaskSpec[] } {
  const issues: SuperParseIssue[] = [];
  const count = tasks.length;
  const keys = tasks.map((task) => superTaskKey(task));

  // —— 模式判定（只看字段是否出现）——
  const hasDepends = tasks.some((task) => task.dependsOn !== undefined);
  const hasBatch = tasks.some((task) => task.batch !== undefined);
  const mode: SuperTaskMode = hasDepends ? "dependency" : hasBatch ? "batch" : "flat";

  // —— 块级错误 ①：混合模式 ——
  if (hasDepends && hasBatch) {
    issues.push({
      kind: "mixed_mode",
      message: "同一个委派块里不得同时使用 dependsOn 与 batch（两种模式只能选一种）",
      blockLevel: true,
    });
  }

  // —— 块级错误 ②：同一任务同时带 dependsOn 与 batch ——
  tasks.forEach((task, index) => {
    if (task.dependsOn === undefined || task.batch === undefined) return;
    issues.push({
      kind: "task_dual_mode",
      message: `tasks[${index}] 同时声明了 dependsOn 与 batch（一个任务只能属于一种模式）`,
      blockLevel: true,
      path: `tasks[${index}]`,
    });
  });

  // —— 块级错误 ③：batch 必须是正整数（1 基）——
  tasks.forEach((task, index) => {
    if (task.batch === undefined) return;
    if (Number.isInteger(task.batch) && task.batch >= 1) return;
    issues.push({
      kind: "invalid_batch",
      message: `tasks[${index}].batch 必须是正整数（1 基），当前是 ${JSON.stringify(task.batch)}`,
      blockLevel: true,
      path: `tasks[${index}].batch`,
    });
  });

  // —— 块级错误 ④：标识唯一性（title 参与标识解析，id 必须块内唯一）——
  const firstTitle = new Map<string, number>();
  const firstId = new Map<string, number>();
  tasks.forEach((task, index) => {
    const title = task.title.trim();
    if (title) {
      const seen = firstTitle.get(title);
      if (seen === undefined) {
        firstTitle.set(title, index);
      } else {
        issues.push({
          kind: "duplicate_title",
          message: `tasks[${index}].title 与 tasks[${seen}].title 重复（title 参与标识解析，必须块内唯一）`,
          blockLevel: true,
          path: `tasks[${index}].title`,
        });
      }
    }
    const id = typeof task.id === "string" ? task.id.trim() : "";
    if (!id) return;
    const seen = firstId.get(id);
    if (seen === undefined) {
      firstId.set(id, index);
    } else {
      issues.push({
        kind: "duplicate_id",
        message: `tasks[${index}].id 与 tasks[${seen}].id 重复（id 必须块内唯一）`,
        blockLevel: true,
        path: `tasks[${index}].id`,
      });
    }
  });

  // —— 依赖解析索引：id 优先，其次 title ——
  const byId = new Map<string, number>();
  const byTitle = new Map<string, number>();
  tasks.forEach((task, index) => {
    const id = typeof task.id === "string" ? task.id.trim() : "";
    if (id && !byId.has(id)) byId.set(id, index);
    const title = task.title.trim();
    if (title && !byTitle.has(title)) byTitle.set(title, index);
  });
  // 原始标题旁路（第二遍）：已登记的存储标题优先，原始标题只做兜底。
  if (extraTitles) {
    extraTitles.forEach((raw, index) => {
      const title = (raw ?? "").trim();
      if (title && !byTitle.has(title)) byTitle.set(title, index);
    });
  }

  // —— 依赖解析（id 优先，其次 title；解析不到的绝不静默忽略）——
  const depTargets: number[][] = [];
  const resolvedRefs: string[][] = [];
  const invalidRefs: { index: number; ref: string }[] = [];
  const missingRefs: { index: number; ref: string }[] = [];
  tasks.forEach((task, index) => {
    const targets: number[] = [];
    const refs: string[] = [];
    for (const raw of task.dependsOn ?? []) {
      const trimmed = typeof raw === "string" ? raw.trim() : "";
      if (!trimmed) {
        // 空标识不是「没有依赖」，是写坏了 —— 必须报出来。
        invalidRefs.push({ index, ref: typeof raw === "string" ? raw : String(raw) });
        refs.push(typeof raw === "string" ? raw : String(raw));
        continue;
      }
      const hit = byId.get(trimmed) ?? byTitle.get(trimmed);
      if (hit === undefined) {
        missingRefs.push({ index, ref: trimmed });
        refs.push(trimmed);
        continue;
      }
      targets.push(hit);
      refs.push(keys[hit]!);
    }
    depTargets.push(targets);
    resolvedRefs.push(refs);
  });

  if (invalidRefs.length > 0) {
    issues.push({
      kind: "invalid_depends_on",
      message: `dependsOn 里有空标识：${invalidRefs.map((entry) => `tasks[${entry.index}].dependsOn`).join("、")}`,
      blockLevel: true,
      path: "tasks[].dependsOn",
    });
  }
  if (missingRefs.length > 0) {
    issues.push({
      kind: "dependency_missing",
      message: `依赖引用不存在：${missingRefs.map((entry) => `tasks[${entry.index}].dependsOn → ${entry.ref}`).join("、")}`,
      blockLevel: true,
      path: "tasks[].dependsOn",
    });
  }

  // —— 波次计算 ——
  const waveOf = new Array<number>(count).fill(0);
  if (mode === "dependency") {
    // 最长依赖路径（DFS + 颜色标记，成环即块级错误）。
    const color = new Array<0 | 1 | 2>(count).fill(0); // 0 未访问 / 1 在栈上 / 2 已完成
    const stack: number[] = [];
    // 成环路径用数组承载（不用 `let x: T[] | null = null`：赋值发生在闭包里，
    // 控制流分析会把外面的 `x` 收窄成 null，成环路径反而读不出来）。
    const cyclePath: number[] = [];
    const visit = (index: number): boolean => {
      if (color[index] === 2) return true;
      if (color[index] === 1) {
        const at = stack.indexOf(index);
        cyclePath.push(...stack.slice(at), index);
        return false;
      }
      color[index] = 1;
      stack.push(index);
      for (const dep of depTargets[index]!) {
        if (!visit(dep)) return false;
      }
      stack.pop();
      color[index] = 2;
      const deps = depTargets[index]!;
      waveOf[index] = deps.length === 0 ? 0 : Math.max(...deps.map((dep) => waveOf[dep]!)) + 1;
      return true;
    };
    for (let index = 0; index < count; index += 1) {
      if (!visit(index)) break;
    }
    if (cyclePath.length > 0) {
      issues.push({
        kind: "dependency_cycle",
        message: `依赖成环：${cyclePath.map((index) => tasks[index]!.title).join(" → ")}`,
        blockLevel: true,
        path: "tasks[].dependsOn",
      });
    }
  } else if (mode === "batch") {
    // batch 的离散排名（升序压缩成 0..n-1）；没填 batch 的任务归 wave 0。
    const batchValues = [
      ...new Set(tasks.filter((task) => task.batch !== undefined).map((task) => task.batch!)),
    ].sort((a, b) => a - b);
    const rank = new Map<number, number>();
    batchValues.forEach((value, index) => rank.set(value, index));
    tasks.forEach((task, index) => {
      waveOf[index] = task.batch === undefined ? 0 : (rank.get(task.batch) ?? 0);
    });
  }

  // —— 汇总波次表 ——
  const waves: string[][] = [];
  const taskWave: Record<string, number> = {};
  tasks.forEach((task, index) => {
    const wave = waveOf[index]!;
    while (waves.length <= wave) waves.push([]);
    waves[wave]!.push(keys[index]!);
    taskWave[keys[index]!] = wave;
  });

  const canonicalTasks = tasks.map((task, index) => {
    if (task.dependsOn === undefined) return task;
    const refs = resolvedRefs[index]!;
    const unchanged = refs.length === task.dependsOn.length && refs.every((ref, i) => ref === task.dependsOn![i]);
    return unchanged ? task : { ...task, dependsOn: refs };
  });

  const hasBlockError = issues.some((issue) => issue.blockLevel);
  return {
    plan: {
      mode,
      waves: hasBlockError ? [] : waves,
      taskWave: hasBlockError ? {} : taskWave,
      issues,
    },
    canonicalTasks,
  };
}

/** 收栏标记（必须独占一行）。 */
const FENCE_CLOSE = /^```[ \t]*$/;

/** 一个解析失败的委派指令块。 */
export interface SuperInvalidBlock {
  /** 块正文原文（宿主只取长度提示用户，不把整段回灌进 toast）。 */
  body: string;
  /** 失败原因（中文短语，直接进 toast —— 只报「无法解析」等于没报）。 */
  reason: string;
  /**
   * 字段级诊断（如 `tasks[0].task 必须是字符串`）。
   *
   * `reason` 是给人看的一句话；这里是逐条的具体位置，混在合法块里被丢弃的
   * 畸形条目也走同一份措辞，用户/模型才能一眼定位是哪个字段写错了。
   */
  issues?: string[];
}

/**
 * 围栏还没收起时的续扫锚点。
 *
 * 流式输出里一个块会横跨几十个 chunk，宿主每来一段就重扫一次整段文本；长任务
 * 书（上万字符）加上未闭合的等待期，重扫是平方级的浪费。把「开栏在哪」带回去，
 * 下次就能从断点续扫。
 *
 * 这里**只**记开栏位置：曾经还有一个 `scannedTo`（正文扫到哪），但它只写不读
 * —— 拿它当收栏搜索的起点会让同一个块的结论随流式分片大小漂移（宿主某一帧
 * 派发出去了，转录侧整段重扫却判未闭合，退化成 JSON 墙），所以它被删掉了：
 * 判定不再依赖分片大小，只依赖块本身的内容。
 */
export interface SuperPendingFence {
  /** 开栏行的行首偏移。 */
  lineStart: number;
}

export interface SuperDirectiveScan {
  /** 解析成功的指令块，每个块一组任务。 */
  blocks: SuperTaskSpec[][];
  /** 解析失败的块（宿主据此提示用户，不静默吞掉）。 */
  invalidBlocks: SuperInvalidBlock[];
  /**
   * 字段级诊断汇总（如 `tasks[1] 必须是对象`）。
   *
   * 合法块里被丢弃的畸形条目也在这里 —— 宿主仍然派发其余合法任务，但要补一条
   * warning 说明「哪几条被忽略了」，不能让畸形条目静默消失。
   */
  issues: string[];
  /**
   * 扫描结束位置（消费偏移）。调用方把它当作下一轮的起点 —— 已消费的块不会
   * 被二次派发，即使同一段文本在后续 chunk 里再次出现。
   */
  end: number;
  /** 有围栏未闭合时的续扫锚点（宿主把它原样带进下一次扫描）。 */
  pendingOpen?: SuperPendingFence;
}

/**
 * 任务标题缺失 / 异常时看板标题位的明确占位（中文源语言，webview 侧过 t() 翻译）。
 *
 * 派发层对缺 title 的任务是**严格拒绝**的（见 parseDirectiveValue），不会用正文顶替；
 * 这个常量只服务于「转录卡 / 容错拆分的展示」——让标题位显示一个明确的占位，
 * 而不是把整段任务描述挤到标题位（用户实测过的 bug）。
 */
export const SUPER_UNTITLED_TASK = "未命名任务";

/** 标题清洗：压空白、截断到 40 字（看板一行放得下）。 */
export function normalizeSuperTitle(raw: string, fallback = "超流体"): string {
  const cleaned = raw.replace(/\s+/g, " ").trim();
  if (!cleaned) return fallback;
  return cleaned.length > 40 ? `${cleaned.slice(0, 39)}…` : cleaned;
}

/**
 * 委派载荷的稳定指纹（跨通道去重）。
 *
 * 模型经常把同一份委派写两遍：先在思考里写一遍，再在正文里写一遍（或同一轮
 * 里重复写）。思考与正文各有一个滚动扫描器（缓冲不能共用，见 panel 的
 * `superThoughtScan`），所以「同一份载荷」只能在**载荷层**判定：把任务的
 * title / task / 附件归一化后序列化成一个稳定字符串，宿主按这个键记账，
 * 命中就跳过该任务。
 *
 * 归一化只折叠「语义相同、写法不同」的差异：空白折叠、路径分隔符统一、
 * 附件顺序排序（宿主按内容复制，不看顺序）。附件名、路径、内联数据与 MIME
 * 都参与指纹 —— 只差附件的两份委派不是同一份载荷。
 *
 * **刻意不把依赖字段（id / dependsOn / batch）算进指纹**：内置工具的 schema
 * 不声明它们（见 `vendor/iflow-fork/bundle/super-agent-loader.cjs`），网关侧
 * 可能把多出来的字段剔掉 —— 同一份委派走「工具通道」与走「围栏通道」就会因
 * 为字段被剔而算出两个指纹，判重失效 → 同一批任务被派发两次。指纹只认
 * title / task / attachments，两条通道的判重口径因此保持一致。
 */
export function superDirectiveDedupeKey(tasks: readonly SuperTaskSpec[]): string {
  const normalizeText = (value: string | undefined): string => (value ?? "").replace(/\s+/g, " ").trim();
  return JSON.stringify(
    tasks.map((task) => ({
      title: normalizeText(task.title),
      task: normalizeText(task.task),
      attachments: (task.attachments ?? [])
        .map((attachment) =>
          JSON.stringify({
            name: normalizeText(attachment.name),
            path: (attachment.path ?? "").replace(/\\/g, "/").trim(),
            data: attachment.data ?? "",
            mimeType: (attachment.mimeType ?? "").trim().toLowerCase(),
          }),
        )
        .sort(),
    })),
  );
}

/**
 * 协议块区域（围栏式 / 工具调用式）—— 宿主派发与转录渲染共用的判定结果。
 */
export interface SuperProtocolRegion {
  /** 围栏语言；工具调用式载荷固定 `super-agent`（它没有围栏语言）。 */
  language: string;
  /** 区域起点（围栏开栏行 / 工具调用式标记）。 */
  start: number;
  /** 区域终点（围栏收栏之后 / 载荷末尾）。 */
  end: number;
  /**
   * 消费偏移：宿主拿它当「已扫到哪」（渲染仍用 {@link end} 的完整区间）。
   *
   * **行首收栏只消费到该行行首**：流式里行首的 ``` 既可能是收栏，也可能是下一
   * 帧才补齐语言的**开栏**（这一帧恰好断在 ` ``` ` 与 `super-agent` 之间）。把
   * 整行吃掉，等语言补齐时这个围栏就再也认不出来了 —— 实测就是这种分片把后面
   * 那个合法块整段吞掉（宿主零派发、零提示）。紧贴载荷的收栏（`...}````）没有
   * 这种歧义，等于 {@link end}。
   */
  consumedEnd?: number;
  /** 载荷正文（围栏正文 / 工具调用式载荷原文）。 */
  body: string;
  /** 解析出的任务；null = 载荷非法或不是委派载荷。 */
  tasks: SuperTaskSpec[] | null;
  /** 载荷非法的原因（宿主据此提示用户）。 */
  reason?: string;
  /** 该载荷的字段级诊断（合法块里被丢弃的条目也在这里）。 */
  issues?: string[];
  /** 载荷没收全（流式中间态）—— 区域尚未成形。 */
  pending: boolean;
}

/** 载荷的来源路径（围栏式 / 工具调用式）。 */
type PayloadSource = "fence" | "tool";

/**
 * 载荷区间账本：围栏路径与工具调用式路径共用。
 *
 * 为什么按**载荷区间**判重而不是按标记位置：标记只是「协议标记」出现的地方，
 * 散文里随口一句「I'll use super-agent:」就会把标记放到围栏之外；载荷区间才
 * 是「同一份载荷」的唯一标识。两条路径认领到同一段区间，就只能派发一次。
 *
 * 内容指纹是第二道防线：同一条委派被模型用两种写法各写一遍时（围栏 + 工具
 * 调用式），区间可能不重叠但内容一样，此时也只算一次。指纹只在**两条路径之
 * 间**比较：同一路径里写两遍同样的围栏是两段独立的委派，不在这里合并。
 */
class PayloadLedger {
  private readonly spans: Array<{
    start: number;
    end: number;
    fingerprint: string;
    source: PayloadSource;
  }> = [];

  /** 认领一段载荷；已经被别的路径认领过则返回 false（重复，不再派发）。 */
  claim(start: number, end: number, fingerprint: string, source: PayloadSource): boolean {
    for (const span of this.spans) {
      // 区间重叠 = 同一份载荷（另一条路径已经消费过它）。
      if (start < span.end && span.start < end) return false;
      // 同一份载荷写了两遍（跨路径）。
      if (span.source !== source && fingerprint.length > 0 && span.fingerprint === fingerprint) return false;
    }
    this.spans.push({ start, end, fingerprint, source });
    return true;
  }
}

/**
 * 找出文本里的协议块区域（围栏式 + 工具调用式），按起点排序。
 *
 * **宿主派发与转录渲染必须用同一个函数**：两边各抄一份近似规则时，同一段文本
 * 两边会给出不同判定 —— 一边认得的形态另一边认不得，于是出现「宿主已派发
 * （面板有等待汇报的 pill）、转录里却是一堵 JSON 墙」（用户实测截图
 * 2026-11-12：模型把围栏开栏粘在前一段散文后面，开栏不在独占一行，载荷是
 * 单行 JSON）。
 *
 * 两类区域互斥，判据是**载荷区间**而不是标记位置：落在围栏载荷区间内（或与
 * 它重叠）的工具调用式载荷不再单独成块（围栏路径已经消费过它，再算一次会重
 * 复派发 / 出两张卡）。只看标记位置会漏判：助手在围栏之前的散文里写一句
 * 「I'll use super-agent:」，标记就落到了围栏跨度之外，同一份载荷于是被两条
 * 路径各派发一次（宿主开两个子会话、双倍 token、转录出两张重复卡）。
 *
 * 两条路径共用同一个 {@link PayloadLedger}：载荷区间重叠、或内容指纹相同，
 * 就只算一次。围栏块尚未闭合时（流式中间态）整段归属这个块：后面的文本可能
 * 还在写，既不当别的协议块，也不单独派发。
 */
export function findSuperProtocolRegions(
  text: string,
  from = 0,
  accept: (language: string) => boolean = () => true,
): SuperProtocolRegion[] {
  return scanSuperProtocolRegions(text, from, accept).regions;
}

/** 协议块扫描的结果：区域 + 还在等载荷的标记位置。 */
interface SuperProtocolScan {
  regions: SuperProtocolRegion[];
  /**
   * 还在等载荷的「工具调用式」标记位置（流式中间态）。
   *
   * 标记后 80 字符内没有 `{` / `[` 时有两种情况：窗口还没填满（载荷可能下
   * 一块才到，还在等），或者窗口已经填满、里面确实没有载荷（模型只是随口提了
   * 一嘴，不会再有载荷了）。只有前者算「还在等」。
   */
  waitingToolStart?: number;
}

/**
 * 扫出协议块区域（围栏式 + 工具调用式）。
 *
 * 两条判定路径共用一个 {@link PayloadLedger}：围栏路径先认领自己那段载荷的
 * 区间，工具调用式路径随后看到区间重叠（或内容指纹相同）就跳过，同一份载荷
 * 只派发一次。
 */
function scanSuperProtocolRegions(
  text: string,
  from: number,
  accept: (language: string) => boolean,
): SuperProtocolScan {
  const regions: SuperProtocolRegion[] = [];
  /** 已闭合围栏块的范围（工具调用式载荷落在里面就不再单独成块）。 */
  const fenceSpans: Array<[number, number]> = [];
  /** 两条路径共用的「已消费载荷」账本。 */
  const ledger = new PayloadLedger();
  let cursor = from;
  let pending = false;

  while (cursor < text.length) {
    const open = findSuperFenceOpen(text, cursor, accept);
    if (!open) break;
    let resolved = resolveSuperDirectiveBlock(text, open, { language: open.language });
    if (resolved.kind === "unclosed") {
      // 后面已经出现一个**完整**协议围栏 → 这个开栏被模型放弃了（漏收栏 /
      // 只在工具调用式包裹里写了一半）。一个真正还在流式输出的围栏后面不可能
      // 已经有一个完整围栏，所以此时可以安全跳过它继续扫，而不是把扫描永久
      // 钉在这里（旧实现因此把后面那个合法块整段吞掉：零派发、零提示）。
      if (!hasLaterClosedProtocolFence(text, open, accept)) {
        // 真·流式中间态：停在开栏处，等后续 chunk 补齐（消费偏移不越过它）。
        regions.push({
          language: open.language,
          start: open.lineStart,
          end: open.lineStart,
          body: "",
          tasks: null,
          pending: true,
        });
        pending = true;
        break;
      }
      // 载荷其实已经写全的委派块：按载荷收尾收口照常派发 —— 一份写全了的委派
      // 不该因为模型漏写收栏就静默丢失。载荷没写全 / 非法的块只跳过：**不推进
      // 消费偏移**，它身后的合法围栏照常解析。
      //
      // 动作块不走这条路：它的执行在 `extractSuperActions` 里另有一套判定
      // （同样跳过被放弃的开栏），这里若收口会让转录出卡而宿主没执行。
      resolved =
        directiveLangOf(open.language) === "tasks"
          ? resolveSuperDirectiveBlock(text, open, {
              language: open.language,
              allowImplicitClose: true,
            })
          : { kind: "unclosed" };
      if (resolved.kind === "unclosed") {
        cursor = open.bodyStart;
        continue;
      }
    }
    const parsed = open.language === "super-agent" ? parseDirectiveBody(resolved.body) : null;
    // 围栏路径先认领这段载荷的区间：工具调用式路径随后看到重叠就跳过（同一份
    // 载荷只派发一次）。坏块也要认领，否则同一段坏 JSON 会被两条路径各报一次。
    ledger.claim(resolved.bodyStart, resolved.bodyEnd, resolved.body, "fence");
    const consumed = consumedEndOfClosedRegion(text, resolved);
    regions.push({
      language: open.language,
      start: open.lineStart,
      end: resolved.closeEnd,
      consumedEnd: consumed,
      body: resolved.body,
      tasks: parsed && parsed.ok ? parsed.tasks : null,
      ...(parsed && !parsed.ok ? { reason: parsed.reason } : {}),
      ...(parsed && parsed.issues.length > 0 ? { issues: parsed.issues } : {}),
      pending: false,
    });
    fenceSpans.push([open.lineStart, resolved.closeEnd]);
    // 游标必须严格前进（行首收栏回退到行首也不会退到开栏之前）。
    cursor = consumed > cursor ? consumed : open.bodyStart;
  }

  let waitingToolStart: number | undefined;
  if (!pending) {
    const toolStyle = findToolStylePayloads(text, from);
    waitingToolStart = toolStyle.waitingStart;
    for (const match of toolStyle.payloads) {
      if (fenceSpans.some(([start, end]) => match.marker >= start && match.marker < end)) continue;
      // 载荷区间已经被围栏路径认领 → 同一份载荷，不重复派发。
      if (!ledger.claim(match.start, match.end, match.body, "tool")) continue;
      regions.push({
        language: TOOL_STYLE_MARKER,
        start: match.marker,
        end: match.end,
        body: match.body,
        tasks: match.tasks,
        ...(match.tasks
          ? {}
          : {
              reason:
                match.issues && match.issues.length > 0
                  ? `工具调用式载荷里的任务字段非法（${match.issues[0]}）`
                  : "工具调用式载荷里的任务字段非法",
            }),
        ...(match.issues && match.issues.length > 0 ? { issues: match.issues } : {}),
        pending: false,
      });
    }
  }

  regions.sort((a, b) => a.start - b.start);
  return {
    regions,
    ...(waitingToolStart === undefined ? {} : { waitingToolStart }),
  };
}

/**
 * 这个开栏之后是否已经出现一个**完整**的协议围栏。
 *
 * 是 → 当前开栏被模型放弃了（漏了收栏 / 只在工具调用式包裹里写了一半）：一个
 * 真正还在流式输出的围栏后面不可能已经有一个完整围栏，所以此时可以安全跳过它
 * 继续扫，而不是把扫描永久钉在这里。探测是有界的（`maxProbes`）—— 连续几个被
 * 放弃的开栏后面跟一个完整块时，也能一路跳过去。
 */
function hasLaterClosedProtocolFence(
  text: string,
  open: SuperDirectiveOpen,
  accept: (language: string) => boolean,
  maxProbes = 8,
): boolean {
  let cursor = open.bodyStart;
  for (let probe = 0; probe < maxProbes; probe++) {
    const next = findSuperFenceOpen(text, cursor, accept);
    if (!next) return false;
    if (resolveSuperDirectiveBlock(text, next, { language: next.language }).kind === "closed") return true;
    cursor = next.bodyStart;
  }
  return false;
}

/**
 * 一个已闭合协议块实际能消费到哪里（宿主消费偏移 / 扫描游标）。
 *
 * **行首收栏不能整行算进已消费区间**：流式里行首的 ``` 既可能是收栏，也可能是
 * 下一帧才补齐语言的**开栏**（这一帧恰好断在 ` ``` ` 与 `super-agent` 之间）。
 * 把整行吃掉，等语言补齐时这个围栏就再也认不出来了 —— 实测就是这种分片把后面
 * 那个合法块整段吞掉（宿主零派发、零提示）。所以行首收栏只消费到**该行行首**，
 * 下一帧从那里重扫：它若真是开栏就会被认出来；它若真是收栏，重扫只会多走一行
 * （收栏行不是开栏，不产出任何东西，也不会重复派发 —— 载荷已经在区间之外）。
 *
 * 紧贴载荷的收栏（`...}````）不存在这种歧义，照旧整段消费。
 */
function consumedEndOfClosedRegion(
  text: string,
  resolved: Extract<SuperDirectiveResolution, { kind: "closed" }>,
): number {
  const lineStart = text.lastIndexOf("\n", resolved.closeAt - 1) + 1;
  const prefix = text.slice(lineStart, resolved.closeAt);
  // 收栏落在行首（最多 3 个空格缩进）→ 只消费到行首；否则是粘在载荷尾巴上的
  // 收栏，整段消费。
  return /^[ \t]{0,3}$/.test(prefix) ? lineStart : resolved.closeEnd;
}

/**
 * 从主 Agent 的回复文本里扫出委派指令块。
 *
 * 逐块解析：开栏 → 收集正文直到收栏 → JSON.parse。JSON 必须是
 * `{ "tasks": [{ "title", "task" }] }` 或直接的数组；`task` 与 `title` 都**必填非空**。
 * 缺 title / title 为空白的条目会被拒绝并给出字段级原因（绝不拿 task 正文顶到标题位）。
 *
 * 解析失败的块不会中断扫描 —— 它们被收集进 `invalidBlocks`，宿主据此给用户
 * 一条明确提示，而不是假装什么都没发生。
 *
 * 围栏块之外还有一条**兜底路径**：模型有时不按围栏块输出，而是把载荷写成
 * 「工具调用」语法（见 {@link findToolStylePayloads}）。两条路径解析出同一份
 * 任务列表，且互不重复派发。
 *
 * 协议块区域由 {@link findSuperProtocolRegions} 统一找出 —— 与转录渲染
 * （{@link splitSuperDirectiveSegments}）同源，「宿主派发出来的载荷，转录里
 * 一定出卡片」。
 */
export function extractSuperDirectives(
  text: string,
  fromOffset = 0,
  pending?: SuperPendingFence,
): SuperDirectiveScan {
  const core = scanSuperDirectives(text, fromOffset, pending);
  return {
    blocks: core.blocks,
    invalidBlocks: core.invalidBlocks,
    issues: core.issues,
    end: core.end,
    ...(core.pendingOpen ? { pendingOpen: core.pendingOpen } : {}),
  };
}

/** 扫描的内部结果：比公开形态多两样东西（死区 + 还在等的标记位置）。 */
interface SuperDirectiveScanCore extends SuperDirectiveScan {
  /**
   * 死区：这段前缀已经消费或已经扫过，不会再产出指令，扫描缓冲可以丢掉。
   *
   * 正在写的围栏（`pendingOpen`）与还在等载荷的工具调用式标记不在死区里：它
   * 们的载荷可能下一块才到。
   */
  deadEnd: number;
  /** 还在等载荷的「工具调用式」标记位置（流式中间态）。 */
  waitingToolStart?: number;
}

/** 扫描委派指令的内部实现（公开 API 与流式扫描器共用）。 */
function scanSuperDirectives(
  text: string,
  fromOffset = 0,
  pending?: SuperPendingFence,
): SuperDirectiveScanCore {
  const blocks: SuperTaskSpec[][] = [];
  const invalidBlocks: SuperInvalidBlock[] = [];
  const issues: string[] = [];
  let end = fromOffset;
  let pendingOpen: SuperPendingFence | undefined;

  // 上一轮停在未闭合的开栏处时，宿主会把锚点带回来：从那里续扫，不再把已经
  // 确认不含指令的前缀（长会话里可能上百 KB）重扫一遍。
  const from = pending && pending.lineStart >= fromOffset ? pending.lineStart : fromOffset;

  // 协议块区域与转录渲染同源（findSuperProtocolRegions）：宿主派发出来的载荷，
  // 转录里一定出卡片。
  const scanned = scanSuperProtocolRegions(text, from, () => true);
  for (const region of scanned.regions) {
    if (region.pending) {
      // 还没收全（流式中间态）—— 停在这里，等后续 chunk 补齐。正文里的代码
      // 围栏不会让它提前结束：收栏靠 JSON 结构定位，见 resolveSuperDirectiveBlock。
      end = region.start;
      pendingOpen = { lineStart: region.start };
      break;
    }
    // 消费偏移用 consumedEnd（渲染用 region.end 的完整区间）：行首那行 ``` 可能
    // 是下一帧才补齐语言的开栏，不能整行算进已消费区间（见 consumedEndOfClosedRegion）。
    const consumedEnd = region.consumedEnd ?? region.end;
    if (consumedEnd > end) end = consumedEnd;
    // 动作块（super-agent-actions）由 extractSuperActions 处理，这里只跳过。
    if (region.language !== "super-agent") continue;
    if (region.issues && region.issues.length > 0) issues.push(...region.issues);
    if (region.tasks) blocks.push(region.tasks);
    else if (region.body) {
      invalidBlocks.push({
        body: region.body,
        reason: region.reason ?? "载荷不是合法 JSON",
        ...(region.issues && region.issues.length > 0 ? { issues: region.issues } : {}),
      });
    }
  }

  // 还在等载荷的工具调用式标记：只有落在最后一个完整块**之后**才算「还在等」。
  // 落在前面说明模型随后已经写出了别的委派块 —— 那个标记只是散文里提了一嘴，
  // 它的载荷不会再来（真来了也是坏块），留着只会把缓冲一直钉住。
  let waitingToolStart = scanned.waitingToolStart;
  if (waitingToolStart !== undefined && waitingToolStart < end) waitingToolStart = undefined;

  // 死区：扫过且不会再产出指令的前缀。三个上界取最小：
  //
  // ① 尾巴保护：缓冲末尾固定留 SCAN_TAIL_GUARD_CHARS 个字符。标记可能被切成
  //    两半（这一帧结尾 "``"、下一帧开头 "`super-agent"），前半截被丢掉，下一
  //    帧补齐也认不出来 —— 委派静默丢失。
  // ② 正在写的围栏：载荷下一块才到。
  // ③ 还在等载荷的工具调用式标记：同上。
  let deadEnd = Math.max(0, text.length - SCAN_TAIL_GUARD_CHARS);
  if (pendingOpen) deadEnd = Math.min(deadEnd, pendingOpen.lineStart);
  if (waitingToolStart !== undefined) deadEnd = Math.min(deadEnd, waitingToolStart);

  return {
    blocks,
    invalidBlocks,
    issues,
    end,
    ...(pendingOpen ? { pendingOpen } : {}),
    deadEnd,
    ...(waitingToolStart === undefined ? {} : { waitingToolStart }),
  };
}

/**
 * 扫描缓冲的「尾巴保护」长度（字符）。
 *
 * 流式输出里标记可能正好被切成两半：这一帧结尾是 "``"，下一帧开头才是
 * "`super-agent"。扫描只看得到完整标记，于是「这一帧没有标记」—— 如果把扫过
 * 的前缀整个丢掉，标记的前半截也跟着没了，下一帧补齐也认不出来（委派静默
 * 丢失）。
 *
 * 保留缓冲末尾这么多字符，任何可能还在写的标记都跨不过这个尾巴：围栏标记最长
 * 十几个字符，工具调用式标记的载荷必须落在标记后 80 字符内
 * （TOOL_STYLE_PAYLOAD_GAP）。
 */
const SCAN_TAIL_GUARD_CHARS = 160;

/**
 * 扫描缓冲的上限刻度（字符）。
 *
 * 实际边界由「死区裁剪」给出：死区之外只剩三样东西 —— 尾巴保护
 * （SCAN_TAIL_GUARD_CHARS）、正在写的围栏（正文最多 MAX_UNCLOSED_SPAN 字符）
 * 与没收口的工具调用式载荷（最多 MAX_INCOMPLETE_TOOL_PAYLOAD 字符），三者之和
 * 就是这个上限量级。超过它说明裁剪没生效 —— 测试据此钉住「缓冲不随会话长度
 * 增长」。
 */
export const MAX_SUPER_SCAN_BUFFER_CHARS = 512 * 1024;

/**
 * 委派指令的流式扫描器。
 *
 * 宿主原来把主会话的助手文本攒在一个只增不减的字符串里：长会话里缓冲无界增长
 * （每来一个 chunk 还要把整段文本重扫一遍，平方级）。扫描器自己持有滚动缓冲、
 * 消费偏移与续扫锚点，扫完就把**死区**丢掉（已经消费的块、已经扫过且不会再
 * 产出指令的散文、不在等的标记），缓冲因此有界。
 *
 * 用法：宿主每收到一段助手文本就 `push(chunk)`，拿返回的 `blocks` 去派发。
 */
export class SuperDirectiveScanner {
  /** 滚动缓冲（已裁剪：只保留还没消费、还可能产出指令的部分）。 */
  private text = "";
  /** 已消费偏移（相对当前缓冲）。 */
  private offset = 0;
  /** 还没收起的围栏（续扫锚点）。 */
  private pending?: SuperPendingFence;

  /** 当前缓冲长度（诊断与测试用）。 */
  get bufferLength(): number {
    return this.text.length;
  }

  /** 已消费的偏移（相对当前缓冲）。 */
  get consumed(): number {
    return this.offset;
  }

  /** 丢掉全部状态（换会话时用）。 */
  reset(): void {
    this.text = "";
    this.offset = 0;
    this.pending = undefined;
  }

  /** 追加一段流式文本，扫出这一段里的委派指令。 */
  push(chunk: string): SuperDirectiveScan {
    if (chunk) this.text += chunk;
    const core = scanSuperDirectives(this.text, this.offset, this.pending);
    this.pending = core.pendingOpen;
    if (core.end > this.offset) this.offset = core.end;
    this.trim(core.deadEnd);
    return {
      blocks: core.blocks,
      invalidBlocks: core.invalidBlocks,
      issues: core.issues,
      end: this.offset,
      ...(this.pending ? { pendingOpen: this.pending } : {}),
    };
  }

  /**
   * 丢掉死区前缀（缓冲因此不随会话长度增长）。
   *
   * 正在写的围栏（`pending`）与还在等载荷的工具调用式标记必须留着：它们的载荷
   * 可能下一块才到，丢了就再也扫不回来。
   */
  private trim(deadEnd: number): void {
    let drop = Math.min(deadEnd, this.text.length);
    if (this.pending) drop = Math.min(drop, this.pending.lineStart);
    if (drop <= 0) return;
    this.text = this.text.slice(drop);
    this.offset = Math.max(0, this.offset - drop);
    if (this.pending) this.pending = { lineStart: this.pending.lineStart - drop };
  }
}

/** 委派标记：模型在「工具调用式」输出里用它点名要委派子会话。 */
const TOOL_STYLE_MARKER = "super-agent";
/** 标记与载荷之间允许的最大间隔（字符）—— 模型通常在标记后一两行内给出载荷。 */
const TOOL_STYLE_PAYLOAD_GAP = 80;

/** 工具调用式载荷的扫描结果。 */
interface ToolStylePayloadScan {
  payloads: ToolStylePayload[];
  /** 还在等载荷的标记位置（流式中间态）。 */
  waitingStart?: number;
}

/** 没收全的工具调用式载荷超过这个长度就当坏块（否则缓冲会被它一直撑住）。 */
const MAX_INCOMPLETE_TOOL_PAYLOAD = 256 * 1024;

interface ToolStylePayload {
  /** 解析出的任务；null = 看起来是委派载荷但内容非法（宿主据此提示用户）。 */
  tasks: SuperTaskSpec[] | null;
  /** 字段级诊断（如 `tasks[0].task 必须是字符串`）。 */
  issues?: string[];
  /** 载荷原文。 */
  body: string;
  /** 标记偏移（渲染侧据此把包裹标记一起纳入卡片）。 */
  marker: number;
  /** 载荷起始偏移。 */
  start: number;
  /** 载荷结束偏移（不含）。 */
  end: number;
}

/**
 * 找「工具调用式」的委派载荷。
 *
 * 背景（实测 2026-11-10）：sensenova-6.8-flash-lite 收到「并行委派两个子会话」
 * 的要求后，输出的是 `<｜DSML｜tool-super-agent>{"tasks":[...]}</tool-super-agent>`
 * —— 载荷仍是合法的 tasks JSON，只是包裹标记是工具调用而不是 markdown 围栏。
 * 本扩展允许接入任意 OpenAI 兼容端点，各家模型的工具调用写法并不一致
 * （`<｜DSML｜tool-xxx>`、`<tool_call>{...}</tool_call>`……），所以宿主不能
 * 只认一种写法。
 *
 * 锚点是**标记本身**而不是某种固定语法：标记 → 不远处的一个 `{` / `[` →
 * 配对的 JSON → 严格的任务校验。判定链任一环不成立就不派发，模型把协议
 * 示例原样抄回来（占位符任务）同样不会误派发。
 */
function findToolStylePayloads(text: string, from: number): ToolStylePayloadScan {
  const out: ToolStylePayload[] = [];
  let searchFrom = from;
  let waitingStart: number | undefined;
  while (searchFrom < text.length) {
    const marker = text.indexOf(TOOL_STYLE_MARKER, searchFrom);
    if (marker === -1) break;
    const after = marker + TOOL_STYLE_MARKER.length;
    const start = findPayloadStart(text, after);
    if (start === -1) {
      // 标记后面 80 字符内没有载荷。**不能就此结束扫描**：后面还可能有另一个
      // 完整的委派载荷（旧实现直接 break，后面的载荷被静默吞掉，既不派发也不
      // 报错，用户以为派了其实没有）。继续往后找下一个标记。
      //
      // 窗口还没填满时，这个标记仍在等载荷（下一块可能就带上 `{`），扫描缓冲
      // 不能把这一段丢掉；窗口已经填满还找不到，说明模型只是随口提了一嘴，
      // 不会再有载荷了，那段可以丢。
      if (text.length < after + TOOL_STYLE_PAYLOAD_GAP) {
        waitingStart = waitingStart === undefined ? marker : Math.min(waitingStart, marker);
      }
      searchFrom = after;
      continue;
    }
    const close = matchJsonValue(text, start);
    if (close === -1) {
      // JSON 还没收全（流式中间态）—— 跳过这个标记，继续找后面的。载荷没收全
      // 时它还在等：扫描缓冲不能把这一段丢掉（超长的坏载荷除外，它永远不会收
      // 全，留着只会让缓冲一直涨）。
      //
      // 记的是**标记位置**而不是载荷起点：载荷起点之前的标记同样不能丢 ——
      // 标记没了，下一块补齐的载荷就再也配不上对（委派静默丢失）。
      if (text.length - start <= MAX_INCOMPLETE_TOOL_PAYLOAD) {
        waitingStart = waitingStart === undefined ? marker : Math.min(waitingStart, marker);
      }
      searchFrom = after;
      continue;
    }
    const tasks = parseToolStylePayload(text.slice(start, close + 1));
    if (tasks.tasks) {
      out.push({
        tasks: tasks.tasks,
        body: text.slice(start, close + 1),
        marker,
        start,
        end: close + 1,
        ...(tasks.issues.length > 0 ? { issues: tasks.issues } : {}),
      });
      searchFrom = close + 1;
      continue;
    }
    if (tasks.looksLikeDelegation) {
      // 确实是委派载荷但内容非法 —— 交给宿主提示用户，而不是静默丢弃。
      out.push({
        tasks: null,
        body: text.slice(start, close + 1),
        marker,
        start,
        end: close + 1,
        ...(tasks.issues.length > 0 ? { issues: tasks.issues } : {}),
      });
      searchFrom = close + 1;
      continue;
    }
    searchFrom = after;
  }
  return { payloads: out, ...(waitingStart === undefined ? {} : { waitingStart }) };
}

/** 标记之后的第一个 `{` / `[`（超过间隔就当没有载荷）。 */
function findPayloadStart(text: string, after: number): number {
  const limit = Math.min(text.length, after + TOOL_STYLE_PAYLOAD_GAP);
  for (let i = after; i < limit; i++) {
    const ch = text.charAt(i);
    if (ch === "{" || ch === "[") return i;
  }
  return -1;
}

/** 是否是 JSON 里的空白。 */
function isJsonSpace(ch: string): boolean {
  return ch === " " || ch === "\t" || ch === "\n" || ch === "\r";
}

/** JSON 字符串之后允许出现的结构字符。 */
function isJsonStructuralChar(ch: string): boolean {
  return ch === "," || ch === "}" || ch === "]" || ch === ":";
}

/**
 * 判断 `text[index]` 处的 `"` 是不是「字符串真正的收尾」。
 *
 * 模型写长任务书时经常在正文里放**未转义的 ASCII 引号**（实测 2026-11-12：
 * 委派块因此既派发不了、也退化成一堵 JSON 墙）。朴素的「遇到引号就出串」会把
 * 结构读歪；真收尾的引号后面必然跟着结构字符（`,` `}` `]` `:`）或空白后跟结构
 * 字符 —— 合法 JSON 里字符串内部的引号必然已转义，不会满足这个条件。于是裸引号
 * 可以被安全地留在正文里。
 *
 * 文本用尽时返回 false：字符串还没收尾 —— 那是流式中间态，不是「刚好写完」。
 */
function isJsonStringTerminator(text: string, index: number, limit: number): boolean {
  let i = index + 1;
  while (i < limit && isJsonSpace(text.charAt(i))) i++;
  if (i >= limit) return false;
  return isJsonStructuralChar(text.charAt(i));
}

/** JSON 结构扫描的状态。 */
type JsonStructureStatus =
  /** 括号配对、字符串闭合 → 载荷到此结束。 */
  | "complete"
  /** 文本用尽时字符串还开着 → 载荷可能还在写（流式中间态）。 */
  | "unterminated"
  /** 字符串都闭合了但括号没配平 → 载荷写坏了。 */
  | "unbalanced"
  /** 括号类型对不上 → 载荷写坏了。 */
  | "mismatch"
  /** 根本不是 JSON（散文前缀之类）。 */
  | "notJson";

interface JsonStructure {
  status: JsonStructureStatus;
  /** `complete` 时的结束偏移（含）。 */
  end: number;
}

/**
 * 扫描一个 JSON 值的结构，并区分几种「不可用」。
 *
 * 关键在于把「载荷还在写」和「载荷写坏了」分开 —— 前者要等下一段，后者要立刻
 * 报非法（旧实现两者都当成「还在写」，于是坏载荷既派发不了、也不报错，转录那边
 * 还会退化成一堵 JSON 墙）。
 */
function scanJsonStructure(text: string, start: number, limit: number): JsonStructure {
  const open = text.charAt(start);
  if (open !== "{" && open !== "[") return { status: "notJson", end: -1 };
  const stack: string[] = [];
  let inString = false;
  let escaped = false;
  for (let i = start; i < limit; i++) {
    const ch = text.charAt(i);
    if (inString) {
      if (escaped) escaped = false;
      else if (ch === "\\") escaped = true;
      else if (ch === '"' && isJsonStringTerminator(text, i, limit)) inString = false;
      continue;
    }
    if (ch === '"') {
      inString = true;
      continue;
    }
    if (ch === "{" || ch === "[") {
      stack.push(ch);
      continue;
    }
    if (ch === "}" || ch === "]") {
      const expected = ch === "}" ? "{" : "[";
      if (stack.pop() !== expected) return { status: "mismatch", end: -1 };
      if (stack.length === 0) return { status: "complete", end: i };
    }
  }
  return { status: inString ? "unterminated" : "unbalanced", end: -1 };
}

/**
 * 从 `{` / `[` 开始找配对的结束符（跳过字符串字面量与转义）。
 * 找不到返回 -1 —— 流式中间态的半截 JSON。
 */
function matchJsonValue(text: string, start: number): number {
  const scan = scanJsonStructure(text, start, text.length);
  return scan.status === "complete" ? scan.end : -1;
}

/**
 * 解析工具调用式的载荷。除了直接的 `{"tasks":[...]}` / 裸数组，还认得模型
 * 常用的参数包装体（`{"name":"super-agent","arguments":{"tasks":[...]}}`）。
 *
 * 返回 `looksLikeDelegation` 区分「这不是委派载荷」（例如 `super-agent-actions`
 * 的动作块）与「是委派载荷但内容非法」—— 后者要被宿主提示，前者要静默忽略。
 */
function parseToolStylePayload(body: string): {
  tasks: SuperTaskSpec[] | null;
  looksLikeDelegation: boolean;
  issues: string[];
} {
  const direct = parseDirectiveBody(body);
  if (direct.ok) return { tasks: direct.tasks, looksLikeDelegation: true, issues: direct.issues };
  const loose = parseJsonLoose(body);
  if (!loose.ok) return { tasks: null, looksLikeDelegation: false, issues: direct.issues };
  const parsed = loose.value;
  if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed)) {
    return { tasks: null, looksLikeDelegation: false, issues: direct.issues };
  }
  const record = parsed as Record<string, unknown>;
  if ("tasks" in record) return { tasks: null, looksLikeDelegation: true, issues: direct.issues };
  for (const key of ["arguments", "parameters", "input", "args"]) {
    const inner = record[key];
    if (typeof inner !== "object" || inner === null || Array.isArray(inner)) continue;
    const tasks = parseDirectiveBody(JSON.stringify(inner));
    if (tasks.ok) return { tasks: tasks.tasks, looksLikeDelegation: true, issues: tasks.issues };
    if ("tasks" in (inner as Record<string, unknown>)) {
      return { tasks: null, looksLikeDelegation: true, issues: tasks.issues };
    }
  }
  return { tasks: null, looksLikeDelegation: false, issues: direct.issues };
}

interface FenceMatch {
  /** 围栏所在行的行首偏移。 */
  lineStart: number;
  /** 围栏行之后的正文起始偏移。 */
  bodyStart: number;
  /** 围栏行之后的行尾偏移。 */
  lineEnd: number;
}

/** 找下一个独占一行的围栏（按行谓词判定）。 */
function findFence(
  text: string,
  from: number,
  matches: (line: string) => boolean,
): FenceMatch | null {
  let pos = from;
  while (pos <= text.length) {
    let lineEnd = text.indexOf("\n", pos);
    if (lineEnd === -1) lineEnd = text.length;
    const line = text.slice(pos, lineEnd).replace(/\r$/, "");
    if (matches(line)) {
      return { lineStart: pos, bodyStart: Math.min(lineEnd + 1, text.length), lineEnd: Math.min(lineEnd + 1, text.length) };
    }
    if (lineEnd === text.length) return null;
    pos = lineEnd + 1;
  }
  return null;
}

/**
 * 协议围栏的样式（字符 + 长度）。
 *
 * 判定必须覆盖 **Markdown 渲染器真正认得的围栏形态**：只要 marked 会把它渲染成
 * 带 `super-agent` 语言标签的代码块，转录里就必须出卡片，否则就是用户截图里的
 * 「一堵 JSON 墙」。CommonMark 允许：
 *  - 最多 3 个空格缩进；
 *  - ``` 或 ~~~（至少 3 个），收栏必须同字符且不短于开栏；
 *  - info string 前可有空白，语言取 info string 的第一个词。
 *
 * 2026-11-13 用项目自带的 marked 实测：`  ```super-agent`、` ``` super-agent`、
 * `~~~super-agent`、` ```super-agent json` 全部渲染成 language-super-agent
 * 代码块 —— 而旧实现只认「零缩进 + ``` + 语言紧贴」，这些形态被判未闭合，
 * 整段退回 Markdown，于是「宿主派发了、转录仍是一堵 JSON 墙」。
 */
interface SuperFenceStyle {
  char: "`" | "~";
  /** 围栏字符长度（收栏必须 ≥ 它）。 */
  length: number;
}

/** info string 的第一个词是否是协议语言（大小写不敏感，含 super-agent-*）。 */
const SUPER_FENCE_LANGUAGE = /^super-agent(?:-[a-z0-9_-]+)?$/i;

/** 解析一行开栏；不是协议围栏返回 null。 */
function matchSuperFenceOpenLine(line: string): (SuperFenceStyle & { language: string }) | null {
  const match = /^( {0,3})(`{3,}|~{3,})([^\r\n]*)$/.exec(line);
  if (!match) return null;
  const run = match[2] ?? "";
  const info = (match[3] ?? "").trim();
  const word = info.split(/\s+/)[0] ?? "";
  if (!SUPER_FENCE_LANGUAGE.test(word)) return null;
  return {
    char: run.charAt(0) === "~" ? "~" : "`",
    length: run.length,
    // 语言统一小写：宿主与渲染都按小写协议名判定，模型的大小写写法不再分叉。
    language: word.toLowerCase(),
  };
}

/** 一行是否是 `style` 的收栏（最多 3 空格缩进、同字符、不短于开栏、其后只剩空白）。 */
function isSuperFenceCloseLine(line: string, style: SuperFenceStyle): boolean {
  const match = /^( {0,3})(`{3,}|~{3,})[ \t]*$/.exec(line);
  if (!match) return false;
  const run = match[2] ?? "";
  return run.charAt(0) === style.char && run.length >= style.length;
}

/**
 * 找下一个独占一行的协议围栏开栏 —— **宿主派发与转录渲染共用的唯一一个入口**。
 *
 * 两边各抄一份近似规则时（一边只认 `super-agent`、一边认 `super-agent-*`），
 * 同一段文本两边会给出不同判定：一边认得的形态另一边认不得，于是出现
 * 「宿主已派发（面板有等待汇报的 pill）、转录里仍是一堵 JSON 墙」
 * （用户实测截图 2026-11-12：模型把围栏开栏粘在散文后面，载荷是单行 JSON）。
 *
 * `accept` 按语言挑选：宿主与渲染必须用同一份规则，否则同源判定无从谈起。
 */
function findSuperFenceOpen(
  text: string,
  from: number,
  accept: (language: string) => boolean,
): (SuperDirectiveOpen & { language: string }) | null {
  let pos = from;
  while (pos <= text.length) {
    let lineEnd = text.indexOf("\n", pos);
    if (lineEnd === -1) lineEnd = text.length;
    const line = text.slice(pos, lineEnd).replace(/\r$/, "");
    const fence = matchSuperFenceOpenLine(line);
    if (fence && accept(fence.language)) {
      return {
        language: fence.language,
        lineStart: pos,
        bodyStart: Math.min(lineEnd + 1, text.length),
        fenceChar: fence.char,
        fenceLength: fence.length,
      };
    }
    if (lineEnd === text.length) return null;
    pos = lineEnd + 1;
  }
  return null;
}

/** 找到的收栏标记：起点 + 围栏字符长度。 */
interface FenceCloseMarker {
  at: number;
  length: number;
}

/** 收栏至少要有几个围栏字符（2 个就够 —— 见下面的宽容说明）。 */
const MIN_CLOSE_RUN = 2;

/**
 * 收栏定位：JSON 结构收尾之后的第一个收栏标记。
 *
 * 标记必须落在行首（最多 3 空格缩进 —— CommonMark 允许，且 marked 认它），或
 * 紧贴载荷收尾（模型把收栏粘在载荷尾巴后面：`...}``` `）。**按「零缩进且独占
 * 一行」匹配会漏掉两种合法形态** —— 宿主在流式某一帧恰好看到独占的 ``` 会派发
 * 出去，转录侧整段重扫却找不到收栏，于是「宿主已派发、转录里仍是一堵 JSON 墙」。
 *
 * 另有两条**刻意的宽容**（2026-11-13 从 `~/.iflow/acp/sessions` 的真实文本里取到，
 * 判严格就正好是那两堵墙；用项目自带的 marked 实测过）：
 *  - 收栏行后面还有内容（` ``` 我在这一轮结束？`、历史里的 ` ```</arg_value:…>`）：
 *    CommonMark 不认它是收栏，marked 会把之后的文本全部吞进代码块 —— 用户看到的
 *    就是那堵 JSON 墙。载荷结构已经收全，这里认它收口，尾巴留给后面的文本段渲染。
 *  - 收栏比开栏短（`~~~` 开、`~~` 收）：marked 同样不闭合，同样认它。
 *
 * 宽容只作用于「结构已收全」的块（本函数唯一调用点），正文由 JSON 结构决定，
 * 收栏位置只界定协议区间的终点 —— 不会把散文吞进卡片正文。
 */
function findCloseMarker(
  text: string,
  from: number,
  style: SuperFenceStyle,
  limit: number = text.length,
): FenceCloseMarker | null {
  let at = text.indexOf(style.char, from);
  // `at < limit`：收栏只能落在**本块的区域**里。越过下一个协议围栏开栏的 ``` 属于
  // 后面那个块 —— 拿它收口会把后面那个块整段吞掉（`end` 越过一个尚未解析的合法
  // 围栏，宿主既不派发也不报错，用户以为派了其实没有）。
  while (at !== -1 && at < limit) {
    let runEnd = at;
    while (runEnd < text.length && text.charAt(runEnd) === style.char) runEnd++;
    const length = runEnd - at;
    if (length >= MIN_CLOSE_RUN) {
      const lineStart = text.lastIndexOf("\n", at - 1) + 1;
      const indent = text.slice(lineStart, at);
      if (at === from || (indent.length <= 3 && /^[ \t]*$/.test(indent))) {
        return { at, length };
      }
    }
    at = text.indexOf(style.char, at + 1);
  }
  return null;
}

/** 正文里的 JSON 结构不可用时最多试几个收栏候选（防病态文本拖死扫描）。 */
const MAX_CLOSE_CANDIDATES = 8;

/**
 * 载荷看起来是 JSON 但迟迟收不全时，从开栏到文本末尾最多容忍多少字符。
 *
 * 不设上限的话，一个括号永远不配对的损坏块会让扫描永久停在「等收栏」，同一
 * 段之后的任何委派指令都不会再被看到；而正常任务的载荷远小于这个尺度，超过
 * 就按损坏块处理（退回候选收口，判非法并消费），保证后续文本仍能继续扫描。
 */
const MAX_UNCLOSED_SPAN = 512 * 1024;

/** 跳过空白，返回第一个非空白字符的偏移（到底返回 -1）。 */
function skipWhitespace(text: string, from: number): number {
  for (let i = from; i < text.length; i++) {
    const ch = text.charAt(i);
    if (ch !== " " && ch !== "\t" && ch !== "\n" && ch !== "\r") return i;
  }
  return -1;
}

/**
 * 解析指令块正文的结果。
 *
 * 两个分支都带 `issues`：
 *  - `ok:false`：整块不可用，`issues` 是逐条字段级诊断（如
 *    `tasks[0].task 必须是字符串`），`reason` 是给 toast 的一句话；
 *  - `ok:true`：`issues` 通常为空；**混合载荷**（部分条目畸形、部分合法）里
 *    非法条目被丢弃，`tasks` 保留合法项，`issues` 记下被丢掉的条目 ——
 *    「静默丢一半」正是这次要消灭的故障。
 */
type DirectiveParse =
  | { ok: true; tasks: SuperTaskSpec[]; issues: string[] }
  | { ok: false; reason: string; issues: string[] };

/** 委派载荷的公共解析结果（`parseSuperDelegationPayload` 的返回类型）。 */
export type SuperDelegationPayloadParse = DirectiveParse;

/**
 * 把多条字段级诊断压成一句可读的原因（最多列 3 条，其余只报数量）。
 *
 * 直接 join 一整份超长载荷会产出几百字的 toast；前 3 条足够定位问题。
 */
function summarizeIssues(issues: readonly string[]): string {
  const head = issues.slice(0, 3).join("；");
  return issues.length > 3 ? `${head}；等 ${issues.length} 处` : head;
}

/** 附件列表的字段级校验：数组元素必须是字符串（或带字符串 path 的对象）。 */
function validateDirectiveAttachments(raw: unknown): string | null {
  if (raw === undefined || raw === null) return null;
  if (!Array.isArray(raw)) return "attachments 必须是数组";
  for (let i = 0; i < raw.length; i++) {
    const entry = raw[i];
    if (typeof entry === "string") continue;
    if (typeof entry === "object" && entry !== null && !Array.isArray(entry)) {
      const record = entry as { path?: unknown };
      if (typeof record.path === "string" && record.path.trim()) continue;
    }
    return `attachments[${i}] 必须是字符串或带 path 的对象`;
  }
  return null;
}

/**
 * 委派载荷的公共解析入口（原始值，可以是 JSON 字符串）。
 *
 * 工具调用帧的 `args` 可能是对象，也可能是装着 JSON 的字符串；两者都收，
 * 字符串走项目已有的宽松解析（修原始换行 / 尾逗号）。载荷畸形时返回
 * `ok:false` + 具体 `issues`，宿主据此给出可诊断的错误，而不是静默丢弃。
 */
export function parseSuperDelegationPayload(raw: unknown): SuperDelegationPayloadParse {
  let value: unknown = raw;
  if (typeof raw === "string") {
    const loose = parseJsonLoose(raw);
    if (!loose.ok) return { ok: false, reason: "载荷不是合法 JSON", issues: [] };
    value = loose.value;
  }
  if (!value || typeof value !== "object") {
    return { ok: false, reason: "载荷必须是对象或数组", issues: [] };
  }
  return parseDirectiveValue(value);
}

/** 解析指令块正文。 */
function parseDirectiveBody(body: string): DirectiveParse {
  const parsed = parseJsonLoose(body);
  if (!parsed.ok) return { ok: false, reason: "载荷不是合法 JSON", issues: [] };
  return parseDirectiveValue(parsed.value);
}

/**
 * 任务 `id` 的解析：非字符串 = 块级错误；空白串按「没写」处理。
 *
 * 新字段一律**显式解析 + 校验** —— 未知字段被静默忽略正是这次改造要消灭的
 * 失败模式（模型写了 dependsOn，宿主却当没看见，依赖语义整段丢失）。
 */
function parseSuperTaskId(
  raw: unknown,
  where: string,
  blockIssues: SuperParseIssue[],
): string | undefined {
  if (raw === undefined || raw === null) return undefined;
  if (typeof raw !== "string") {
    blockIssues.push({
      kind: "invalid_id",
      message: `${where}.id 必须是字符串`,
      blockLevel: true,
      path: `${where}.id`,
    });
    return undefined;
  }
  const trimmed = raw.trim();
  return trimmed ? trimmed : undefined;
}

/**
 * 任务 `dependsOn` 的解析：必须是字符串数组；否则块级错误。
 *
 * 元素不是字符串（数字 / 对象 / null）同样非法 —— 依赖标识是**标识**，
 * 写坏了就不能猜。
 */
function parseSuperTaskDependsOn(
  raw: unknown,
  where: string,
  blockIssues: SuperParseIssue[],
): string[] | undefined {
  if (raw === undefined || raw === null) return undefined;
  if (!Array.isArray(raw)) {
    blockIssues.push({
      kind: "invalid_depends_on",
      message: `${where}.dependsOn 必须是字符串数组`,
      blockLevel: true,
      path: `${where}.dependsOn`,
    });
    return undefined;
  }
  const out: string[] = [];
  for (const entry of raw) {
    if (typeof entry !== "string") {
      blockIssues.push({
        kind: "invalid_depends_on",
        message: `${where}.dependsOn 必须是字符串数组`,
        blockLevel: true,
        path: `${where}.dependsOn`,
      });
      return undefined;
    }
    out.push(entry);
  }
  return out;
}

/**
 * 任务 `batch` 的解析：必须是数字（是不是正整数由波次计算统一判）。
 *
 * 非数字 = 块级错误（模型把批次写成了字符串 / 布尔，猜不出意图）。
 */
function parseSuperTaskBatch(
  raw: unknown,
  where: string,
  blockIssues: SuperParseIssue[],
): number | undefined {
  if (raw === undefined || raw === null) return undefined;
  if (typeof raw !== "number" || !Number.isFinite(raw)) {
    blockIssues.push({
      kind: "invalid_batch",
      message: `${where}.batch 必须是正整数（1 基）`,
      blockLevel: true,
      path: `${where}.batch`,
    });
    return undefined;
  }
  return raw;
}

/** 指令块正文（载荷本身已是 JSON 值）的解析 —— 校验逻辑与文本入口完全同源。 */
function parseDirectiveValue(value: unknown): DirectiveParse {
  const rawTasks = Array.isArray(value)
    ? value
    : typeof value === "object" && value !== null && Array.isArray((value as { tasks?: unknown }).tasks)
      ? (value as { tasks: unknown[] }).tasks
      : null;
  if (!rawTasks) return { ok: false, reason: "缺少 tasks 数组", issues: [] };

  const tasks: SuperTaskSpec[] = [];
  /** 与 {@link tasks} 同下标的**原始标题**（未截断）——依赖引用的兜底索引。 */
  const rawTitles: string[] = [];
  const issues: string[] = [];
  /** 块级错误（新增字段的类型问题）：一旦出现，整块拒绝。 */
  const blockIssues: SuperParseIssue[] = [];
  for (let index = 0; index < rawTasks.length; index++) {
    const entry = rawTasks[index];
    const where = `tasks[${index}]`;
    // 数组条目是「把 task 写成了字符串数组」的典型畸形（`tasks:[["a","b"]]`）：
    // 报 `task 必须是字符串` 才能指向模型真正写错的那一层。
    if (Array.isArray(entry)) {
      issues.push(`${where}.task 必须是字符串`);
      continue;
    }
    if (typeof entry !== "object" || entry === null) {
      issues.push(`${where} 必须是对象`);
      continue;
    }
    const record = entry as {
      title?: unknown;
      task?: unknown;
      attachments?: unknown;
      id?: unknown;
      dependsOn?: unknown;
      batch?: unknown;
    };
    if (typeof record.task !== "string") {
      issues.push(`${where}.task 必须是字符串`);
      continue;
    }
    if (record.title !== undefined && record.title !== null && typeof record.title !== "string") {
      issues.push(`${where}.title 必须是字符串`);
      continue;
    }
    const attachmentIssue = validateDirectiveAttachments(record.attachments);
    // 附件是任务的附属信息：非法元素由 parseDirectiveAttachments 逐个跳过（既有
    // 兼容行为），这里只补一条诊断，不因为一个坏附件就把整条合法任务丢掉。
    if (attachmentIssue) issues.push(`${where}.${attachmentIssue}`);
    // 新字段（id / dependsOn / batch）：显式解析 + 校验，写坏了绝不静默忽略。
    const id = parseSuperTaskId(record.id, where, blockIssues);
    const dependsOn = parseSuperTaskDependsOn(record.dependsOn, where, blockIssues);
    const batch = parseSuperTaskBatch(record.batch, where, blockIssues);
    const task = record.task.trim();
    // A task that is still a placeholder (the model echoed the documented
    // example back) is skipped — opening a child session for "<任务说明>"
    // would burn a process for nothing.
    if (!task || isPlaceholderTask(task)) continue;
    const rawTitle = typeof record.title === "string" ? record.title.trim() : "";
    // title 必填：缺 / 空白 / 占位符一律拒绝该条，绝不拿 task 正文顶到标题位。
    // 这是「委派卡标题位显示整段任务描述」的根因修复 —— 调用方必须显式给 title。
    if (!rawTitle || isPlaceholderTask(rawTitle)) {
      issues.push(`${where}.title 必填（每个任务都必须有非空标题，不能用任务正文当标题）`);
      continue;
    }
    const attachments = parseDirectiveAttachments(record.attachments);
    tasks.push({
      title: normalizeSuperTitle(rawTitle),
      task,
      ...(attachments.length > 0 ? { attachments } : {}),
      ...(id ? { id } : {}),
      ...(dependsOn ? { dependsOn } : {}),
      ...(batch !== undefined ? { batch } : {}),
    });
    rawTitles.push(rawTitle);
  }
  // 块级错误优先：整块拒绝，绝不部分派发（半派发 = 依赖语义静默丢失）。
  if (blockIssues.length > 0) {
    const blockMessages = superParseIssueMessages(blockIssues);
    return {
      ok: false,
      reason: `载荷格式错误：${summarizeIssues(blockMessages)}`,
      issues: [...issues, ...blockMessages],
    };
  }
  // 一条都派不出去不是「成功但为空」：模型可能只给了标题、或把协议示例原样
  // 抄了回来。宿主需要知道这件事（否则用户只看到「什么都没发生」）。畸形条目
  // 的原因要进 reason —— 只报「没有任务」会让用户和模型都没法自查。
  if (tasks.length === 0) {
    return {
      ok: false,
      reason:
        issues.length > 0
          ? `载荷格式错误：${summarizeIssues(issues)}`
          : "没有可派发的任务（task 为空或全是占位符）",
      issues,
    };
  }
  // 波次计算 + 依赖校验：混合模式 / 成环 / 悬空依赖 / 重复标识 / 非法批次
  // 都是**块级**错误 —— 整块拒绝并回报，绝不静默部分派发。
  const { plan, canonicalTasks } = planSuperWavesInternal(tasks, rawTitles);
  if (plan.issues.some((issue) => issue.blockLevel)) {
    const planMessages = superParseIssueMessages(plan.issues);
    return {
      ok: false,
      reason: `载荷格式错误：${summarizeIssues(planMessages)}`,
      issues: [...issues, ...planMessages],
    };
  }
  return { ok: true, tasks: canonicalTasks, issues };
}

/**
 * 宽松解析 JSON：先按原样 parse，失败再修一次。
 *
 * 模型写委派载荷时最常见的三种毛病（都实测出现过）：正文按原始换行铺开而
 * 不给 `\n` 转义（Windows 路径里的 `\P` 之类更会把转义写坏）、尾逗号、
 * 字符串里裸的控制字符。这些都不改变载荷的**语义**，直接判非法会让整次委派
 * 静默失效，所以先做一次保守修补再交给 JSON.parse —— 修不好照样失败，绝不
 * 编造内容。
 */
export function parseJsonLoose(text: string): { ok: true; value: unknown } | { ok: false } {
  try {
    return { ok: true, value: JSON.parse(text) };
  } catch {
    // 落到下面的修复路径。
  }
  try {
    return { ok: true, value: JSON.parse(repairJson(text)) };
  } catch {
    return { ok: false };
  }
}

/**
 * 修补常见的 JSON 写法问题。只做「保住原文含义」的变换：
 * - 字符串里的原始换行 / 回车 / 制表符 → 转义序列；
 * - 非法的转义（`\P`、`\a`…）→ 转义反斜杠本身，原文照旧可读；
 * - 尾逗号（`,}` / `,]`）→ 丢掉逗号。
 * 引号本身写坏（裸 `"` 截断字符串）不在修复范围内：那已经无法分辨边界。
 */
function repairJson(text: string): string {
  let out = "";
  let inString = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text.charAt(i);
    if (!inString) {
      if (ch === '"') {
        inString = true;
        out += ch;
        continue;
      }
      if (ch === ",") {
        const next = nextNonWhitespace(text, i + 1);
        if (next === "}" || next === "]") continue;
      }
      out += ch;
      continue;
    }
    if (ch === "\\") {
      const next = text.charAt(i + 1);
      if (next === '"' || next === "\\" || next === "/" || next === "b" || next === "f" || next === "n" || next === "r" || next === "t") {
        out += ch + next;
        i++;
        continue;
      }
      if (next === "u") {
        const hex = text.slice(i + 2, i + 6);
        if (/^[0-9a-fA-F]{4}$/.test(hex)) {
          out += `\\u${hex}`;
          i += 5;
          continue;
        }
      }
      out += "\\\\";
      continue;
    }
    if (ch === '"') {
      inString = false;
      out += ch;
      continue;
    }
    if (ch === "\n") out += "\\n";
    else if (ch === "\r") out += "\\r";
    else if (ch === "\t") out += "\\t";
    else if (ch >= " ") out += ch;
  }
  return out;
}

function nextNonWhitespace(text: string, from: number): string {
  for (let i = from; i < text.length; i++) {
    const ch = text.charAt(i);
    if (ch !== " " && ch !== "\t" && ch !== "\n" && ch !== "\r") return ch;
  }
  return "";
}

/**
 * 委派指令里的附件列表。只接受路径 —— base64 图片不可能由模型可靠地写出，
 * 而一段被流式扫描的巨型 base64 只会拖垮协议。用户的粘贴图片由宿主自己补
 * 进同一个列表（见 `ChatPanel.currentTurnAttachments`）。
 */
export function parseDirectiveAttachments(raw: unknown): SuperAttachment[] {
  if (!Array.isArray(raw)) return [];
  const out: SuperAttachment[] = [];
  for (const entry of raw) {
    if (out.length >= MAX_SUPER_ATTACHMENTS) break;
    if (typeof entry === "string") {
      const target = entry.trim();
      if (target && !isPlaceholderTask(target)) out.push({ name: attachmentBaseName(target), path: target });
      continue;
    }
    if (typeof entry !== "object" || entry === null) continue;
    const record = entry as { path?: unknown; name?: unknown };
    if (typeof record.path !== "string" || !record.path.trim()) continue;
    const target = record.path.trim();
    if (isPlaceholderTask(target)) continue;
    const rawName = typeof record.name === "string" ? record.name.trim() : "";
    out.push({
      name: normalizeAttachmentName(rawName || attachmentBaseName(target)),
      path: target,
    });
  }
  return out;
}

/** 路径的末段（不引 node:path —— 本模块被 webview 一起打包）。 */
function attachmentBaseName(target: string): string {
  const trimmed = target.replace(/[\\/]+$/, "");
  const parts = trimmed.split(/[\\/]/);
  return parts[parts.length - 1] || "附件";
}

/** 展示名清洗：压空白、去掉控制字符、截断到 80 字。 */
function normalizeAttachmentName(raw: string): string {
  const cleaned = raw.replace(/[\u0000-\u001f]/g, " ").replace(/\s+/g, " ").trim();
  if (!cleaned) return "附件";
  return cleaned.length > 80 ? `${cleaned.slice(0, 79)}…` : cleaned;
}

/** 占位符形态的任务 / 标题（模型把协议示例原样抄了回来）。 */
function isPlaceholderTask(text: string): boolean {
  const trimmed = text.trim();
  if (!trimmed) return true;
  if (/^<[^<>]{1,60}>$/.test(trimmed)) return true;
  return trimmed === "..." || trimmed === "…" || trimmed === "TODO";
}

// ---------------------------------------------------------------------------
// 协议块的统一解析（宿主派发与转录渲染共用同一份实现）
// ---------------------------------------------------------------------------
//
// 协议块（```super-agent / ```super-agent-actions）是**同一个协议**的两个读者：
// 宿主据此派发 / 执行，转录据此渲染成卡片。两边必须对「块在哪里结束、正文是
// 什么」给出**同一个**答案 —— 否则会出现「宿主已经派发了，转录却把它当普通
// 代码块」（用户看到一堵 JSON 墙，子会话其实已经在跑）或反过来。
//
// 判定链（两侧完全一致）：
//  1. JSON 结构定位收栏（任务书正文里自带的 ``` 不是收栏）；
//  2. 结构不可用时按收栏候选逐个试，取第一个正文「可用」的；
//  3. 「可用」的判定两侧同源（tasks 用 parseDirectiveBody 的同等判定，actions
//     用等价的动作形状校验）—— 判定不同 → 选到的收栏不同 → 边界就不同；
//  4. 载荷确实写坏了（结构不配对 / 散文前缀）时按候选收口并判非法，**不再**
//     无限期等下去（旧实现对 `{` 开头的坏块永远返回「未闭合」，宿主静默吞掉、
//     转录退化成 JSON 墙）；
//  5. 正文还在流式输出中（任务书没收尾）→ 判未闭合，等下一段。

/** 协议块的语言类别：决定正文怎么校验、坏掉时怎么降级。 */
export type SuperDirectiveLang = "tasks" | "actions" | "other";

/** 围栏语言 → 语言类别。 */
function directiveLangOf(language: string): SuperDirectiveLang {
  if (language === "super-agent") return "tasks";
  if (language === "super-agent-actions") return "actions";
  return "other";
}

/** 协议块的开栏信息（宿主与渲染共用同一形状）。 */
export interface SuperDirectiveOpen {
  /** 开栏行的行首偏移。 */
  lineStart: number;
  /** 正文起始偏移（开栏行之后）。 */
  bodyStart: number;
  /** 围栏字符（` 或 ~）；缺省按反引号处理。 */
  fenceChar?: "`" | "~";
  /** 围栏字符长度（收栏必须 ≥ 它）；缺省 3。 */
  fenceLength?: number;
}

/**
 * 协议块的边界判定结果。
 *
 * `bodyStart` / `bodyEnd` 是**载荷正文在原文里的区间**（不含开栏行与收栏行）。
 * 两条判定路径（围栏式 / 工具调用式）共用同一个「已消费载荷区间」账本，靠它
 * 认出「同一份载荷被两条路径各认领一次」—— 只看标记位置会漏判：助手在围栏
 * 之前的散文里写一句「I'll use super-agent:」，标记就落到了围栏跨度之外，
 * 同一份载荷于是被两条路径各派发一次（两个子会话、双倍 token、两张重复卡）。
 */
export type SuperDirectiveResolution =
  | {
      kind: "closed";
      body: string;
      /** 协议区间的终点（收栏之后；夹了散文时停在载荷收尾）。 */
      closeEnd: number;
      /**
       * 收栏标记（围栏字符）的起点。
       *
       * 消费偏移要用它判断「收栏是不是落在行首」—— 落在行首的 ``` 只消费到
       * 该行行首，下一帧才可能把它补成下一个围栏的开栏（见
       * `consumedEndOfClosedRegion`）。没有真实收栏（按载荷收尾收口）时等于
       * `closeEnd`。
       */
      closeAt: number;
      bodyStart: number;
      bodyEnd: number;
    }
  | { kind: "unclosed" };

/**
 * 正文是否「可用」（宿主与渲染必须同源判定）。
 *
 * tasks 用宿主 `parseDirectiveBody` 的同等判定（能拆出至少一个真任务）；
 * actions 用等价的动作形状校验（能解析出 actions 数组）。两边判定不同 →
 * 两边选到的收栏候选就可能不同 → 转录里会出现「宿主已派发、渲染却是原始协议块」。
 */
function isUsableDirectiveBody(lang: SuperDirectiveLang, body: string): boolean {
  if (lang === "tasks") return parseDirectiveBody(body).ok;
  if (lang === "actions") return parseActionBody(body) !== null;
  return false;
}

/** 收栏候选（正文按候选收栏切分的结果）。 */
interface CloseCandidate {
  body: string;
  closeEnd: number;
  /** 正文区间的结束偏移（收栏行之前）—— 载荷区间账本用它去重。 */
  bodyEnd: number;
  /** 收栏标记（围栏字符）的起点。 */
  closeAt: number;
}

/** 收栏行的围栏字符起点（跳过最多 3 个空格缩进）。 */
function closeMarkerAtLine(text: string, lineStart: number): number {
  let i = lineStart;
  while (i < text.length && (text.charAt(i) === " " || text.charAt(i) === "\t")) i++;
  return i;
}

/**
 * 收栏候选：正文之后最多试 {@link MAX_CLOSE_CANDIDATES} 个收栏。
 *
 * 从开栏往后逐个收栏切分正文 —— 任务书正文里自带的 ``` 会把正文切碎，所以
 * 「第一个收栏」未必是块真正的结尾，用候选逐个试才能找到对的那个。
 *
 * `limit` 是收栏搜索的上界（下一个协议围栏开栏之前）：越过它的 ``` 属于后面
 * 那个块，拿它收口会把那个块整段吞掉。
 */
function collectCloseCandidates(
  text: string,
  bodyStart: number,
  style: SuperFenceStyle,
  limit: number = text.length,
): CloseCandidate[] {
  const out: CloseCandidate[] = [];
  // 只把上界之前的部分交给 findFence：它按行扫，截断处正好是下一个围栏的行首。
  const scoped = limit < text.length ? text.slice(0, limit) : text;
  let searchFrom = bodyStart;
  for (let attempt = 0; attempt < MAX_CLOSE_CANDIDATES; attempt++) {
    const close = findFence(scoped, searchFrom, (line) => isSuperFenceCloseLine(line, style));
    if (!close) break;
    out.push({
      body: text.slice(bodyStart, close.lineStart).trim(),
      closeEnd: close.lineEnd,
      bodyEnd: close.lineStart,
      closeAt: closeMarkerAtLine(scoped, close.lineStart),
    });
    searchFrom = close.lineEnd;
  }
  return out;
}

/**
 * 当前块正文的活动区域终点：下一个 `super-agent*` 围栏之前。
 *
 * 容错拆分只在这个区域里找任务书 —— 否则模型块之后的散文里出现的
 * `"title"` / `"task"` 字样会被当成下一个任务的字段。
 */
function directiveRegionEnd(text: string, bodyStart: number): number {
  const next = findSuperFenceOpen(text, bodyStart, () => true);
  return next ? next.lineStart : text.length;
}

/**
 * 定位一个协议块的正文与收栏 —— 宿主派发与转录渲染的唯一入口。
 *
 * 收栏不能取「正文里的第一行 ```」：模型常把多行任务书按原始换行铺开（而不是
 * JSON 的 `\n` 转义），任务书自己就带一段 markdown 代码围栏，那一行会提前截断
 * 载荷、JSON 必然解析失败（实测 2026-11-11：长任务书 / 内嵌围栏 → 整块判非法，
 * 委派静默不生效）。所以先按 JSON 结构定位载荷的真正结束位置，再从那里往后找
 * 第一行收栏 —— 正文里的围栏落在 JSON 内部，天然不会被误当收栏。
 *
 * JSON 结构不可用（散文前缀、括号不配对、字符串里有裸引号把结构读歪）时退回
 * 按收栏候选逐个试，取第一个正文「可用」的；都不可用就按「坏块」处理：取第一
 * 个候选交给调用方报非法 —— **不再**无限期等下去（旧实现对 `{` 开头的坏块永远
 * 返回「未闭合」，宿主那一侧静默吞掉、转录那一侧退化成 JSON 墙）。
 *
 * 唯一的例外是「正文还在流式输出中」（任务书的值没收尾）：那是流式的正常中间态，
 * 判未闭合等下一段（见 `scanTaskBooks` 的 pending 判定）。
 *
 * 判定不依赖「上一轮扫到哪」：那是流式优化的产物，拿它当收栏搜索的起点会让同
 * 同一个块的结论随流式分片大小漂移（宿主某一帧派出去了，转录侧整段重扫却判未闭
 * 合，退化成 JSON 墙）。
 */
export function resolveSuperDirectiveBlock(
  text: string,
  open: SuperDirectiveOpen,
  options: { language: string; allowImplicitClose?: boolean },
): SuperDirectiveResolution {
  const lang = directiveLangOf(options.language);
  // 围栏样式（缺省反引号 × 3）：收栏必须同字符且不短于开栏。缩进、~~~ 与
  // 更长的反引号围栏都要能收口 —— 这些形态 marked 都会渲染成代码块。
  const style: SuperFenceStyle = {
    char: open.fenceChar ?? "`",
    length: open.fenceLength ?? 3,
  };
  // 「上一轮扫到哪」故意不参与判定：它是流式优化的产物，拿它当收栏搜索的起点
  // 会让同一个块的结论随流式分片大小漂移（宿主某一帧派出去了，转录侧整段重扫
  // 却判未闭合，退化成 JSON 墙）。
  //
  // 它同时是**收栏搜索的上界**：越过下一个协议围栏开栏的 ``` 属于后面那个块。
  // 拿它收口会把后面那个块整段吞掉（实测形态：模型先写了一个漏收栏、载荷却是
  // 完整 JSON 的块，紧接着又写了一个完整块 —— 后者的开栏被前者当成收栏，两个
  // 块一起静默丢失：既没派发，也没有任何提示）。
  const regionEnd = directiveRegionEnd(text, open.bodyStart);
  const jsonStart = skipWhitespace(text, open.bodyStart);
  const structure =
    jsonStart === -1 || jsonStart >= regionEnd
      ? { status: "notJson" as const, end: -1 }
      : scanJsonStructure(text, jsonStart, regionEnd);

  if (structure.status === "complete") {
    // 收栏按字符定位：标记落在行首（正常围栏），或紧贴载荷收尾（模型把收栏
    // 粘在载荷后面：`...}```` `）。按「独占一行」匹配会漏掉后一种形态。
    const close = findCloseMarker(text, structure.end + 1, style, regionEnd);
    if (!close) {
      // 载荷已经写全，收栏却不在本块区域里。调用方只在「后面已经出现完整围栏」
      // 时才置位 allowImplicitClose —— 那说明这一块被模型放弃了（漏收栏），
      // 而它的载荷是一份写全了的委派：按载荷收尾收口照常派发，绝不静默丢掉。
      // 载荷没写全 / 非法的块不在此列（调用方会跳过它继续扫）。
      if (options.allowImplicitClose) {
        const body = text.slice(open.bodyStart, structure.end + 1).trim();
        if (isUsableDirectiveBody(lang, body)) {
          return {
            kind: "closed",
            body,
            closeEnd: structure.end + 1,
            closeAt: structure.end + 1,
            bodyStart: open.bodyStart,
            bodyEnd: structure.end,
          };
        }
      }
      return { kind: "unclosed" };
    }
    // 载荷收尾与收栏之间夹了东西（散文、CLI 历史里的 `</arg_value:…>` 之类）：
    // 正文只取 JSON 跨度，**区间终点也停在载荷收尾** —— 夹进来的文本留给后面的
    // 文本段走 Markdown，不能随收栏一起被消费掉（否则会凭空消失）。
    const gap = text.slice(structure.end + 1, close.at);
    const payloadEnd = structure.end + 1;
    const body = gap.trim()
      ? text.slice(jsonStart, payloadEnd).trim()
      : text.slice(open.bodyStart, close.at).trim();
    const end = gap.trim() ? payloadEnd : close.at + close.length;
    return {
      kind: "closed",
      body,
      closeEnd: end,
      closeAt: close.at,
      bodyStart: open.bodyStart,
      bodyEnd: gap.trim() ? structure.end : close.at,
    };
  }

  // 字符串还开着 = 载荷确实还在写（流式的正常中间态）。此刻任务书正文里可能已经
  // 出现独占的 ``` 行 —— 绝不能拿它当收栏收口，否则半截 JSON 被消费掉，后续
  // chunk 补齐的载荷永远扫不回来（宿主静默吞掉、渲染半截卡片闪烁）。
  if (structure.status === "unterminated") {
    // 逃生阀：字符串超长仍不闭合的不是流式中间态，是损坏块 —— 按第一个收栏
    // 收口（沿用 MAX_UNCLOSED_SPAN 的原始语义），避免单个坏块永久停住扫描。
    if (text.length - open.bodyStart > MAX_UNCLOSED_SPAN) {
      const scoped = regionEnd < text.length ? text.slice(0, regionEnd) : text;
      const close = findFence(scoped, open.bodyStart, (line) => isSuperFenceCloseLine(line, style));
      if (close) {
        return {
          kind: "closed",
          body: text.slice(open.bodyStart, close.lineStart).trim(),
          closeEnd: close.lineEnd,
          closeAt: closeMarkerAtLine(scoped, close.lineStart),
          bodyStart: open.bodyStart,
          bodyEnd: close.lineStart,
        };
      }
    }
    return { kind: "unclosed" };
  }

  // 结构不完整但字符串都闭合了：可能刚好停在某个值之后（流式中间态），也可能
  // 真的写坏了（少括号 / 裸引号把结构读歪）。先按收栏候选找能解析的正文 ——
  // 能解析就说明块是完整的，直接收口。
  const candidates = collectCloseCandidates(text, open.bodyStart, style, regionEnd);
  for (const candidate of candidates) {
    if (isUsableDirectiveBody(lang, candidate.body)) {
      return { kind: "closed", ...candidate, bodyStart: open.bodyStart };
    }
  }

  // 候选都不可用：用容错拆分确认载荷是否已经写完 —— 拆出完整任务书且末尾没有
  // 没收尾字段，说明模型写完了，只是 JSON 结构坏了。此时仍要求真有一行收栏，
  // 否则流式中途的暂时不平衡会被误判成结束。
  if (lang === "tasks") {
    // 只在「这个块的正文范围」里拆：第一个收栏候选之前（与交给调用方的坏块
    // 正文同一边界），没有候选才退回到下一个 super-agent 围栏之前。
    const salvageLimit = candidates[0] ? Math.min(candidates[0].closeEnd, regionEnd) : regionEnd;
    const salvaged = scanTaskBooks(text, open.bodyStart, salvageLimit);
    if (salvaged.books.length > 0 && !salvaged.pending) {
      const scoped = regionEnd < text.length ? text.slice(0, regionEnd) : text;
      const close = findFence(scoped, salvaged.end, (line) => isSuperFenceCloseLine(line, style));
      if (close) {
        return {
          kind: "closed",
          body: text.slice(open.bodyStart, close.lineStart).trim(),
          closeEnd: close.lineEnd,
          closeAt: closeMarkerAtLine(scoped, close.lineStart),
          bodyStart: open.bodyStart,
          bodyEnd: close.lineStart,
        };
      }
    }
  }

  if (candidates.length === 0) return { kind: "unclosed" };
  // 明确的坏块（有收栏却怎么写都解析不了）：取第一个候选收口，交给调用方报
  // 「非法块」或降级展示，绝不无限期等下去（旧实现对 `{` 开头的坏块永远返回
  // 「未闭合」—— 宿主静默吞掉、渲染退化成 JSON 墙）。
  return { kind: "closed", ...candidates[0]!, bodyStart: open.bodyStart };
}

// ---------------------------------------------------------------------------
// 容错拆分（畸形载荷的降级路径）
// ---------------------------------------------------------------------------

/** 容错拆出的一条任务书。 */
interface SalvagedTaskBook {
  title: string;
  task: string;
}

/** 容错扫描的结果。 */
interface TaskBookScan {
  /** 拆出来的任务书（占位符已剔除）。 */
  books: SalvagedTaskBook[];
  /** 末尾还有没收尾的字段 → 载荷可能还在流式输出中。 */
  pending: boolean;
  /** 最后一条任务书的结束偏移（绝对偏移）。 */
  end: number;
}

/** 协议正文里的字段（`"title"` / `"task"`）。 */
interface DirectiveField {
  key: "title" | "task";
  value: string;
  /** 字段值的结束偏移（绝对偏移）。 */
  end: number;
}

/**
 * 找出正文里的一个 `"title"` / `"task"` 字段（值还没读）。
 *
 * 只认 JSON 风格的带引号键 —— 散文里的 `title:` 不算字段（否则模型正文里的
 * 普通文字会被当成任务书）。
 */
function matchDirectiveKey(
  text: string,
  at: number,
  limit: number,
): { key: "title" | "task"; valueStart: number } | null {
  for (const key of ["title", "task"] as const) {
    const token = `"${key}"`;
    if (!text.startsWith(token, at)) continue;
    let i = at + token.length;
    while (i < limit && isJsonSpace(text.charAt(i))) i++;
    if (text.charAt(i) !== ":") continue;
    i++;
    while (i < limit && isJsonSpace(text.charAt(i))) i++;
    return { key, valueStart: i };
  }
  return null;
}

/**
 * 宽容地读一个 JSON 字符串值。
 *
 * 与严格 JSON 的差别只有一处：引号后面必须跟着结构字符（`,` `}` `]` `:`）或文本
 * 结束，才算这个字符串真的收尾；否则它是模型写在正文里的**裸引号**（任务书里
 * 写 `他说："先跑测试"` 是常事），当作正文继续读。这样既能读出完整任务书，
 * 又不会把正文里的裸引号误当成边界。
 *
 * 返回 `terminated: false` 表示值没收尾 —— 载荷还在流式输出中，或已经写坏了。
 */
function readTolerantString(
  text: string,
  start: number,
  limit: number,
): { value: string; end: number; terminated: boolean } | null {
  if (text.charAt(start) !== '"') return null;
  let i = start + 1;
  let value = "";
  while (i < limit) {
    const ch = text.charAt(i);
    if (ch === "\\") {
      const next = text.charAt(i + 1);
      if (next === "") break;
      // \uXXXX：把 4 位十六进制真正解码成字符。原实现把反斜杠丢掉、把
      // `u4E2D` 当普通正文读出，中文任务书因此变成乱码。十六进制非法时
      // 退回普通转义处理（保留原文可读，不伪造内容）。
      if (next === "u") {
        const hex = text.slice(i + 2, i + 6);
        if (/^[0-9a-fA-F]{4}$/.test(hex)) {
          value += String.fromCharCode(parseInt(hex, 16));
          i += 6;
          continue;
        }
      }
      value += decodeJsonEscape(next);
      i += 2;
      continue;
    }
    if (ch === '"') {
      const next = nextNonWhitespace(text, i + 1);
      if (next === "" || next === "," || next === "}" || next === "]" || next === ":") {
        return { value, end: i + 1, terminated: true };
      }
      value += ch;
      i++;
      continue;
    }
    value += ch;
    i++;
  }
  return { value, end: limit, terminated: false };
}

/** JSON 转义字符 → 原字符。 */
function decodeJsonEscape(ch: string): string {
  switch (ch) {
    case "n":
      return "\n";
    case "t":
      return "\t";
    case "r":
      return "\r";
    case "b":
      return "\b";
    case "f":
      return "\f";
    case '"':
      return '"';
    case "\\":
      return "\\";
    case "/":
      return "/";
    default:
      return ch;
  }
}

/**
 * 把字段列表配成任务书。
 *
 * 配对规则（保守，绝不凭空编造内容）：
 *  - 一条任务书 = 一个 `"task"` 的值（标题可以缺，用任务书首行兜底）；
 *  - 标题取**最近**的、且与它之间没有别的任务书的 `"title"`：字段顺序颠倒
 *    （`task` 在前、`title` 在后）也认；
 *  - 正文里出现协议示例 / 占位符任务不算真任务（沿用 isPlaceholderTask）。
 */
function pairTaskBooks(
  fields: DirectiveField[],
): { books: SalvagedTaskBook[]; ends: number[] } {
  const books: SalvagedTaskBook[] = [];
  const ends: number[] = [];
  const usedTitle = new Set<number>();
  for (let f = 0; f < fields.length; f++) {
    const field = fields[f]!;
    if (field.key !== "task") continue;
    const task = field.value.trim();
    if (!task || isPlaceholderTask(task)) continue;
    let title = "";
    let titleIndex = -1;
    for (let j = f - 1; j >= 0; j--) {
      const prev = fields[j]!;
      if (prev.key === "task") break;
      if (prev.key === "title" && !usedTitle.has(j)) {
        title = prev.value.trim();
        titleIndex = j;
        break;
      }
    }
    if (!title) {
      for (let j = f + 1; j < fields.length; j++) {
        const next = fields[j]!;
        if (next.key === "task") break;
        if (next.key === "title") {
          title = next.value.trim();
          titleIndex = j;
          break;
        }
      }
    }
    if (titleIndex >= 0) usedTitle.add(titleIndex);
    // 展示兜底：缺 title 用明确占位，绝不把任务正文（首行）顶到标题位。
    // 注意这是**只读展示**路径（坏载荷的降级预览），不影响派发层的 title 必填。
    const titleText = title && !isPlaceholderTask(title) ? title : SUPER_UNTITLED_TASK;
    books.push({ title: normalizeSuperTitle(titleText, SUPER_UNTITLED_TASK), task });
    ends.push(titleIndex >= 0 ? Math.max(field.end, fields[titleIndex]!.end) : field.end);
  }
  return { books, ends };
}

/**
 * 在正文里容错扫描任务书。
 *
 * 逐个字段往前读（读完一个值就跳过它 —— 任务书正文里嵌套的协议示例因此不会被
 * 当成新的任务），末尾若还有没收尾的字段，说明载荷可能还在流式输出中。
 */
function scanTaskBooks(text: string, from: number, limit: number): TaskBookScan {
  const fields: DirectiveField[] = [];
  let pending = false;
  let i = from;
  while (i < limit) {
    const key = matchDirectiveKey(text, i, limit);
    if (!key) {
      i += 1;
      continue;
    }
    const read = readTolerantString(text, key.valueStart, limit);
    if (!read || !read.terminated) {
      // 键在、值没到 → 载荷还在写（或已经写坏）。
      pending = true;
      break;
    }
    fields.push({ key: key.key, value: read.value, end: read.end });
    i = read.end;
  }
  const { books, ends } = pairTaskBooks(fields);
  const end = ends.length > 0 ? ends[ends.length - 1]! : from;
  return { books, pending, end };
}

/**
 * 从无法完整解析的载荷正文里容错拆出任务书。
 *
 * 背景（实测 2026-11-12）：模型写委派载荷时常把长任务书按原始换行铺开、在正文里
 * 写裸引号、或者括号不配对 —— 整体 JSON 解析不了，但「哪个是标题、哪个是任务
 * 书」其实一目了然。整块因此既派发不了、又在转录里退化成一堵 JSON 墙。
 *
 * 提取刻意保守：
 *  - 只认**成对出现**的 `"title"` / `"task"` 字段（值的冒号必须在）；
 *  - 缺 title / 占位 title 时用「未命名任务」占位，字段顺序颠倒也认（这里只做只读展示）；
 *  - 夹杂其它无关字段不影响；
 *  - 占位符任务（模型把协议示例原样抄回来）不算；
 *  - 绝不凭空编造内容：拆不出就返回空数组，调用方按原有的 raw 原因码降级。
 */
export function salvageSuperTasks(body: string): SuperDirectiveTask[] {
  return scanTaskBooks(body, 0, body.length).books.map((book) => ({
    title: book.title,
    task: book.task,
    attachments: [],
  }));
}

// ---------------------------------------------------------------------------
// 汇报文本
// ---------------------------------------------------------------------------

/**
 * 这一批子会话是否**全部**进入终态。
 *
 * 自 2026-11-12 起它**不再**是「向主会话交汇报」的门槛 —— 汇报改成逐个即时
 * 交付（谁先结束谁先汇报，见 {@link SuperReportBuffer.takeSettled}）。它现在
 * 只回答一个事实问题：这一批是不是全部跑完了（看板据此显示「全部结束」）。
 * 空列表没有可汇报的内容。
 */
export function allSuperSessionsSettled(sessions: readonly SuperSessionUi[]): boolean {
  return sessions.length > 0 && sessions.every((s) => isTerminalSuperStatus(s.status));
}

/** 一条待转述的子会话汇报。 */
export interface SuperReportEntry {
  session: SuperSessionUi;
  report: SuperReport;
}

/**
 * 汇报投递去重键：`子会话 id : 执行次数（attempt）`。
 *
 * 子会话重试时 `id` 不变、`attempts` +1（见 {@link retrySuperSession}），单用
 * `id` 作键会让同一子会话不同 attempt 的汇报互相覆盖（只留一条，G13）。按
 * `id:attempt` 键控后：
 *  - 缓冲（{@link SuperReportBuffer}）里每个 attempt 的汇报各占一条，不覆盖；
 *  - 宿主投递队列与 QQ 兜底重投共用这一口径判重 —— 同一条汇报（同 id 同
 *    attempt）只会被投一次，不会被本链路与兜底链路各投一遍；
 *  - 取件时按当前会话的 attempt 校验，过期 attempt 的迟到汇报被忽略，不污染
 *    当前轮。
 */
export function superReportKey(session: Pick<SuperSessionUi, "id" | "attempts">): string {
  return `${session.id}:${session.attempts ?? 1}`;
}

/**
 * 主会话汇报的缓冲区（**逐个即时上报**语义）。
 *
 * 同一子会话的**同一次 attempt** 只保留最后一条汇报：中途的 blocked（等用户
 * 回答）会被随后同 attempt 的 ready 覆盖，汇报里不该出现互相矛盾的中间状态。
 * 不同 attempt 各占一条（键 = {@link superReportKey}），互不覆盖。
 *
 * 取件门槛是**逐个子会话**的：某个子会话一进入终态，它的那条汇报就可以被
 * 取走交给主会话，不必等同一批的其它子会话全部结束。仍在跑的子会话对应的
 * 条目继续留在缓冲里，等它结束再取 —— 于是「谁先结束谁先汇报」，主会话不必
 * 守着最后一个慢子会话。
 *
 * 可靠性（G2）：交给宿主的条目**不立即出队**——{@link drainSettled} 把它标成
 * in-flight，条目仍留在缓冲，直到宿主 {@link confirm} 确认投递成功（主会话
 * 上的 hidden prompt 真的跑起来）。投递失败 / 主会话忙时宿主不确认，下一拍
 * 心跳重投，汇报不会因为「取出即丢」而永久丢失。
 */
export class SuperReportBuffer {
  private readonly pending = new Map<string, SuperReportEntry>();
  /** 已交给宿主投递队列、但还没确认投递成功的键（{@link superReportKey}）。 */
  private readonly inFlight = new Set<string>();

  /**
   * 还没被取走的汇报条数。
   *
   * 非 0 = 「还有汇报欠着主会话」：要么来源子会话还没进终态（条目还得留着），
   * 要么批次已备好但还没投进主会话。宿主用它决定面板要不要呈现忙碌态。
   */
  get size(): number {
    return this.pending.size;
  }

  add(entries: readonly SuperReportEntry[]): void {
    for (const entry of entries) this.pending.set(superReportKey(entry.session), entry);
  }

  /**
   * 取走**来源子会话已经终态**的条目（逐个即时上报，破坏性）。
   *
   * 状态看的是传入的**当前**会话列表（不是条目里的快照）—— 条目是汇报发生
   * 那一刻的副本，可能还停在 blocked / running。
   *
   * 仍在跑的子会话：条目**留在缓冲里**，等它结束后再取（同一 attempt 的条目
   * 会被新汇报覆盖，不会重复转述）。来源子会话已经不在列表里（被清理 / 合并
   * 后释放）的条目不取也不删 —— 交由 {@link takeMissing} 处理。
   *
   * **attempt 校验**：当前会话的 {@link superReportKey} 与条目键不一致时说明
   * 这是过期 attempt 的迟到汇报（子会话已重试到下一次），静默丢弃、不投当前轮。
   *
   * 无可取时返回 null（继续积累）。
   */
  takeSettled(sessions: readonly SuperSessionUi[]): SuperReportEntry[] | null {
    if (this.pending.size === 0) return null;
    const byId = new Map(sessions.map((session) => [session.id, session]));
    const batch: SuperReportEntry[] = [];
    for (const [key, entry] of [...this.pending]) {
      const session = byId.get(entry.session.id);
      if (!session) continue; // 来源已消失：交给 takeMissing 清理。
      if (superReportKey(session) !== key) {
        // 过期 attempt 的迟到汇报：当前会话已重试到别的 attempt，丢弃。
        this.pending.delete(key);
        this.inFlight.delete(key);
        continue;
      }
      if (!isTerminalSuperStatus(session.status)) continue; // 还在跑：留在缓冲。
      batch.push(entry);
      this.pending.delete(key);
      this.inFlight.delete(key);
    }
    return batch.length > 0 ? batch : null;
  }

  /**
   * 取走来源已终态的条目交给宿主投递队列（**非破坏性 + in-flight**，G2）。
   *
   * 与 {@link takeSettled} 同门槛，但返回后条目**仍留在缓冲**，并把它的键标成
   * in-flight —— 于是：
   *  - 宿主把它排进主会话的 hidden prompt 队列后，心跳/看板刷新再调本方法不会
   *    重复返回同一条（幂等，去重键 = {@link superReportKey}）；
   *  - 只有宿主调用 {@link confirm}（sendPrompt 真的跑起来了）才把条目从缓冲
   *    移除。投递失败 / 主会话忙 → 不确认 → 条目留在缓冲，下一拍心跳重投，
   *    汇报不会「取出即丢」。
   *
   * 仍需重投时用 {@link release} 清掉 in-flight 标记（一般不需要：失败时宿主
   * 直接沿用已排队的那条，不再从缓冲取）。
   */
  drainSettled(sessions: readonly SuperSessionUi[]): SuperReportEntry[] | null {
    if (this.pending.size === 0) return null;
    const byId = new Map(sessions.map((session) => [session.id, session]));
    const batch: SuperReportEntry[] = [];
    for (const [key, entry] of [...this.pending]) {
      if (this.inFlight.has(key)) continue; // 已交给投递队列：等 confirm，不重取。
      const session = byId.get(entry.session.id);
      if (!session) continue; // 来源已消失：交给 takeMissing 清理。
      if (superReportKey(session) !== key) {
        // 过期 attempt 的迟到汇报：静默丢弃，不污染当前轮。
        this.pending.delete(key);
        this.inFlight.delete(key);
        continue;
      }
      if (!isTerminalSuperStatus(session.status)) continue; // 还在跑：留在缓冲。
      batch.push(entry);
      this.inFlight.add(key);
    }
    return batch.length > 0 ? batch : null;
  }

  /** 确认这些键对应的汇报已成功投递：从缓冲移除并清 in-flight 标记。 */
  confirm(keys: Iterable<string>): void {
    for (const key of keys) {
      this.pending.delete(key);
      this.inFlight.delete(key);
    }
  }

  /** 放弃这些键的 in-flight 标记（条目留在缓冲，允许下次重新取）。 */
  release(keys: Iterable<string>): void {
    for (const key of keys) this.inFlight.delete(key);
  }

  /**
   * 移除来源子会话已经不存在的条目，**连同汇报正文一起返回**。
   *
   * 子会话被用户清理 / 合并完释放后，它那条汇报再没人能作为「实时汇报」接
   * 收 —— 但结论本身不该就此消失。宿主用返回值把结论以「已归档子会话的迟
   * 到结论」形式落到看板提示里（不伪装成活跃子会话的实时汇报）。返回后条
   * 目从缓冲移除，面板不会卡在忙碌态，也不会重复提示。
   *
   * 仍存在于列表里的条目（含别的会话的子会话）一律保留。
   */
  takeMissing(sessions: readonly SuperSessionUi[]): SuperReportEntry[] {
    if (this.pending.size === 0) return [];
    // 按 superReportKey 判活：来源被清理（不在列表）与来源已重试到别的 attempt
    // （过期 attempt 的迟到汇报）都从缓冲移除。后者不进 dropped —— 过期 attempt
    // 的结论不该被当成「已归档子会话的迟到结论」提示给用户（会与当前轮矛盾）。
    const liveKeys = new Set(sessions.map((session) => superReportKey(session)));
    const dropped: SuperReportEntry[] = [];
    for (const [key, entry] of [...this.pending]) {
      // 已交给投递队列的条目：它会被 hidden prompt 投给主会话，不要再以
      // 「已归档迟到结论」提示一遍（同一汇报两条通道 = 重复）。
      if (this.inFlight.has(key)) continue;
      if (liveKeys.has(key)) continue;
      this.pending.delete(key);
      const stillLive = sessions.some((session) => session.id === entry.session.id);
      if (!stillLive) dropped.push(entry);
    }
    return dropped;
  }

  /**
   * 丢掉来源子会话已经不存在的条目，返回被丢掉的子会话 id。
   *
   * 保留此接口只为兼容只关心 id 的既有调用方；新代码应优先用
   * {@link takeMissing} 拿到完整汇报并如实呈现迟到结论。
   */
  dropMissing(sessions: readonly SuperSessionUi[]): string[] {
    return this.takeMissing(sessions).map((entry) => entry.session.id);
  }

  clear(): void {
    this.pending.clear();
    this.inFlight.clear();
  }
}

/**
 * 按波次分组（纯聚合）。
 *
 * `waveOf` 返回 undefined / 非法值 = 该条目没有声明波次 → 归入 **wave 0** 组。
 * 返回数组的下标即波次号；中间没有条目的波次保留空数组（长度 = 最大波次 + 1）。
 *
 * **刻意不改** {@link SuperReportBuffer.takeSettled} 的「逐个即时交付」语义：
 * 汇报仍然一条一条即时投给主会话，聚合只是上层做「按波次过滤 / 批量重试」
 * 时的视图。
 */
export function groupSuperReportsByWave<T>(
  entries: T[],
  waveOf: (entry: T) => number | undefined,
): T[][] {
  const groups: T[][] = [];
  for (const entry of entries) {
    const raw = waveOf(entry);
    const wave =
      typeof raw === "number" && Number.isFinite(raw) && raw >= 0 ? Math.floor(raw) : 0;
    while (groups.length <= wave) groups.push([]);
    groups[wave]!.push(entry);
  }
  return groups;
}

/**
 * 看板顶部的计数摘要。
 *
 * `cancelled` 单独计数、不计入 `failed`：用户主动停止（或面板关闭时被终止）
 * 不是失败，把它染成红色「未成功」会让人误以为子会话出了故障。
 */
export function summarizeSuperSessions(sessions: readonly SuperSessionUi[]): {
  total: number;
  running: number;
  awaiting: number;
  done: number;
  /** 真失败：提示词报错 / 内核崩溃 / 进程意外退出。 */
  failed: number;
  /** 用户中断。 */
  cancelled: number;
} {
  let running = 0;
  let awaiting = 0;
  let done = 0;
  let failed = 0;
  let cancelled = 0;
  for (const s of sessions) {
    if (s.status === "preparing" || s.status === "running") running++;
    else if (s.status === "awaiting_input") awaiting++;
    else if (s.status === "completed") done++;
    else if (s.status === "failed") failed++;
    else if (s.status === "cancelled") cancelled++;
  }
  return { total: sessions.length, running, awaiting, done, failed, cancelled };
}

// ---------------------------------------------------------------------------
// 看板分组（排序 + 折叠）
// ---------------------------------------------------------------------------

/**
 * 看板分组结果。
 *
 * `visible` 是逐行展开的子会话（已排序）；`folded` 是收成一行历史的那些 ——
 * 已完成且不再需要人动手（改动已自动合并 / 本来就没有东西可合并）。
 */
export interface SuperBoardGroups {
  visible: SuperSessionUi[];
  folded: SuperSessionUi[];
}

/**
 * 是否是「已完成且不再需要人动手」的子会话 —— 看板把它折叠起来。
 *
 * 认两种：`merged`（改动已进主分支）与 `not_needed`（子会话没有产生任何
 * 提交，本来就没有东西可合并）。`pr_created`（改动在 PR 里）与 `skipped` /
 * `conflict` / `failed`（改动还留在分支上）都还需要人看一眼，不该藏起来。
 */
export function isSuperSessionSettled(session: SuperSessionUi): boolean {
  return (
    session.status === "completed" &&
    (session.integration?.state === "merged" || session.integration?.state === "not_needed")
  );
}

/**
 * 排序权重（越小越靠前）。
 *
 *  - 0 等用户应答：只有人在等它，别的都在自己跑。
 *  - 1 进行中（准备中 / 运行中 / 排队中）。
 *  - 2 失败 / 被中断：还能重试，需要人看一眼。
 *  - 3 已完成但改动还没落地（未自动合并 / 合并冲突 / 集成失败 / 没有集成记录）。
 *  - 4 已完成且不再需要人处理（已自动合并 / 无需合并）—— 纯历史，折叠到末尾。
 */
function superBoardRank(session: SuperSessionUi): number {
  if (session.status === "awaiting_input") return 0;
  if (session.status === "preparing" || session.status === "running") return 1;
  if (session.status === "failed" || session.status === "cancelled") return 2;
  if (isSuperSessionSettled(session)) return 4;
  return 3;
}

/**
 * 看板排序 + 折叠分组（纯逻辑）。
 *
 * 同一权重内按创建时间升序（派发顺序），再按 id 兜底 —— 排序是稳定的，
 * 状态一变不会让整列卡片跳来跳去。
 */
export function groupSuperSessionsForBoard(sessions: readonly SuperSessionUi[]): SuperBoardGroups {
  const visible: SuperSessionUi[] = [];
  const folded: SuperSessionUi[] = [];
  for (const session of sessions) {
    if (isSuperSessionSettled(session)) folded.push(session);
    else visible.push(session);
  }
  const byRank = (a: SuperSessionUi, b: SuperSessionUi): number =>
    superBoardRank(a) - superBoardRank(b) ||
    a.createdAt - b.createdAt ||
    (a.id < b.id ? -1 : a.id > b.id ? 1 : 0);
  visible.sort(byRank);
  folded.sort(byRank);
  return { visible, folded };
}

// ---------------------------------------------------------------------------
// 看板摘要（每轮注入主会话的感知层）
// ---------------------------------------------------------------------------

/**
 * 摘要的字符预算。它在**每一轮**主会话请求里出现，必须可控：超预算时从尾部
 * 丢弃条目并明确注明省略了几个，绝不把半截句子喂给模型。
 */
export const SUPER_DIGEST_MAX_CHARS = 4000;

/**
 * 看板每行 summary 的上限。旧值 160 只够放第一句过程描述；提高后仍受
 * `SUPER_DIGEST_MAX_CHARS` 的整体预算约束 —— `buildSuperDigest` 会从尾部
 * 丢弃条目并注明省略几个，每轮的固定成本不变。
 */
export const SUPER_BOARD_SUMMARY_MAX_CHARS = 480;
/** 汇报给主会话的摘要上限：足够容纳子会话写在末尾的完整结论。 */
export const SUPER_REPORT_SUMMARY_MAX_CHARS = 5_000;

/**
 * 汇报文本按**尾部优先**截断，头尾拼接并带明确省略标记（导出供测试断言，
 * 宿主侧汇报摘要与看板行共用同一份实现）。
 *
 * 子会话把「最终结论 / 验证结果」写在最后一段；旧实现的 `slice(0, 799)`
 * （宿主 summarize）与 `slice(0, 160)`（看板行）都只留开头，于是 completed
 * 行与状态上报都以省略号收尾，恰好把用户要的结论砍掉。这里留一小段开头作
 * 语境、主体留给尾部，中间被丢掉的部分用 `[middle omitted]` 明确标注 ——
 * 不静默丢结论，也不把半截句子喂给模型。`flatten` 给看板行用：每条信息
 * 必须只占一行。短文本原样返回（仅 trim / 压平，与旧行为一致）。
 */
export function capReportTail(
  text: string,
  max = SUPER_REPORT_SUMMARY_MAX_CHARS,
  flatten = false,
): string {
  const value = flatten ? text.replace(/\s+/g, " ").trim() : text.trim();
  if (value.length <= max) return value;
  const marker = flatten ? " …[middle omitted]… " : "\n\n…[middle omitted]…\n\n";
  const head = Math.min(400, Math.max(1, Math.floor(max / 6)));
  const tail = Math.max(1, max - head - marker.length);
  return `${value.slice(0, head)}${marker}${value.slice(-tail)}`;
}

export const SUPER_STATUS_LABEL: Record<SuperStatus, string> = {
  preparing: "preparing",
  running: "running",
  awaiting_input: "awaiting you",
  completed: "completed",
  failed: "failed",
  cancelled: "interrupted",
};

/**
 * 压成一行并按尾部优先截断（看板摘要里每条信息只占一行，避免 JSON 式嵌套）。
 * 结论 / 失败原因写在末尾，超长时不能再只留开头 —— 见 `capReportTail`。
 */
function truncateInline(text: string, max: number): string {
  return capReportTail(text, max, true);
}

/**
 * 子会话一行摘要（`buildSuperDigest` 的内部构件，导出供测试断言）。
 *
 * **模型面向**：这一行会被注入主会话的提示词，所以是英文 —— 子会话跑的是
 * 同一份英文系统提示，词表与 `prompts/system-prompt.md` 的看板说明对齐
 * （preparing / running / awaiting you / completed / failed / interrupted）。
 */
export function describeSuperSessionLine(session: SuperSessionUi): string {
  const status = `${SUPER_STATUS_LABEL[session.status]}${
    session.queued && session.status === "preparing" ? " (queued)" : ""
  }${(session.attempts ?? 1) > 1 ? ` (attempt ${session.attempts})` : ""}`;
  const parts = [`- ${session.id} "${session.title}" ${status}`];
  // 有分支才报分支；没有分支的子会话（如跑在主仓工作区的合并子会话）如实报
  // 隔离方式 —— 不能显示一个并不存在的分支名。
  if (session.isolation.branch) parts.push(`branch ${session.isolation.branch}`);
  else parts.push(superIsolationLabelEn(session.isolation));
  if (session.status === "awaiting_input" && session.pending) {
    parts.push(`pending question (request ${session.pending.requestId}): ${truncateInline(describePending(session.pending), 160)}`);
  } else if (session.status === "failed") {
    parts.push(`failure reason: ${truncateInline(session.error ?? "unknown", 160)}`);
  } else if (session.summary) {
    parts.push(`summary: ${truncateInline(session.summary, SUPER_BOARD_SUMMARY_MAX_CHARS)}`);
  }
  if (session.integration) {
    parts.push(
      `changes: ${superIntegrationLabelEn(session.integration)}${
        session.integration.detail ? ` (${truncateInline(session.integration.detail, 120)})` : ""
      }${session.integration.url ? ` ${session.integration.url}` : ""}`,
    );
  }
  return parts.join(" | ");
}

/**
 * 模型面向的委派协议提示（英文，与 `prompts/system-prompt.md` 同一套词表）。
 *
 * 空看板与非空看板都带上它：首轮还没有子会话时，模型最容易凭直觉选错通道。
 * 内置 CLI 现已注册 `super-agent` 工具（见 AGENTS.md 的
 * `super-agent-tool-refactor`），所以**首选工具调用**；只有工具不在列表时
 * （Plan 模式白名单不含它，或旧 bundle 尚未带该工具）才退回正文围栏。管理
 * 动作已合并进同一工具的 `actions` 参数：schema 带它就用工具，否则才退回
 * `super-agent-actions` 围栏 —— 绝不引导模型去调一个不存在的独立工具。
 *
 * 载荷示例必须是**合法 JSON**：`{"title","task"}` 这类缺冒号的简写会被
 * `parseDirectiveBody` 判成「载荷不是合法 JSON」（进 `invalidBlocks`），
 * 模型照抄示例就会零派发。改用带引号的占位符 —— 示例本身可解析，而原样
 * 抄回仍会被占位符规则拒掉，不会派发一条垃圾任务。
 */
const SUPER_DIGEST_HINT = "Dispatch by calling the `super-agent` tool with body {\"tasks\":[{\"title\":\"<title>\",\"task\":\"<self-contained brief>\"}]}; if that tool is not in your list, write the same JSON as a ```super-agent fenced block instead. To manage children, call the `super-agent` tool with {\"actions\":[...]} when its schema exposes `actions`; otherwise emit a ```super-agent-actions fenced block — never call a separate `super-agent-actions` tool. Every task MUST have a non-empty title — a task without one is REJECTED and never dispatched. One block may declare `dependsOn` (another task's `id` or `title` in the same block) or `batch` (1-based) — never both. Dependency example: {\"tasks\":[{\"title\":\"实现数据层\",\"task\":\"按任务书实现数据层\"},{\"title\":\"实现接口层\",\"task\":\"依赖数据层，实现接口层\",\"dependsOn\":[\"实现数据层\"]}]} Batch example: {\"tasks\":[{\"title\":\"实现 A\",\"task\":\"第一批任务\"},{\"title\":\"实现 B\",\"task\":\"第二批任务\",\"batch\":2}]}";

const SUPER_DIGEST_FOOTER = [
  "",
  SUPER_DIGEST_HINT,
  "You can manage the child sessions above: prefer the `super-agent` tool with an {\"actions\":[...]} body when its schema exposes `actions`; otherwise emit a ```super-agent-actions code block whose body is {\"actions\":[...]};",
  "Actions: retry (re-run a failed or interrupted child in its existing working directory), cancel (stop a running one), answer (answer a pending question), cleanup (delete the working directory).",
  "A child whose status is `failed` MUST be retried with the `retry` action (same sessionId, same working directory — its uncommitted work is preserved). Do NOT dispatch a new, equivalent `super-agent` task to redo it: that starts a fresh working directory from zero and discards the work the failed child already did.",
  "Skip `retry` only if the user explicitly asks to abandon the task or its premise is no longer valid — and explain to the user first. Issue one `retry`, never concurrently for the same child. An `interrupted` child is not a failure: do not auto-retry it unless the user asks.",
  "Merging is done by the host, following the integration mode (merge by default, possibly PR): when the \"changes:\" line says merged automatically, do not merge it again;",
  "only when the branch was kept (not merged automatically / merge conflict / no gh CLI) should you run `git merge --no-ff <branch>` yourself (the branch name is on each line above), resolving conflicts by reading the code.",
  "`changes: no merge needed` means the child produced no commits at all — there is nothing to merge; never dispatch a merge child session for it.",
  "The answers of an answer action are keyed by the question header: a string for a single choice, an array of strings for a multi choice. The sessionId must be the exact id shown above.",
].join("\n");

/**
 * 看板标记（**协议哨兵，不是文案**）。
 *
 * 这段 token 跨三个文件联动，改一处就会静默坏掉：
 *  - `prompts/system-prompt.md`：系统提示用「输入里有没有 [child session board]」区分
 *    主会话与子会话（没有 = 子会话 = 忽略编排指令，只做自己的任务）；
 *  - `src/panel/panel.ts`：提示注入按它判定这一轮是不是主会话；
 *  - `test/*`：断言它在。
 *
 * 看板摘要是**模型面向**文本（子会话跑的是同一份英文系统提示），所以正文一律
 * 英文（标题见 {@link SUPER_BOARD_LABEL_EN}）；这个 token 只是协议标识，保留
 * 原样 —— 单独改它的语言会让主会话把自己当成子会话，委派直接失效。
 */
const SUPER_BOARD_MARKER = "[child session board]";

/** 看板标题（模型面向：英文；用户看到的看板 UI 文案在 webview 侧，保持中文）。 */
const SUPER_BOARD_LABEL_EN = "[child-session board]";

/**
 * 主会话每轮看到的结构化看板快照。
 *
 * 这是「主会话管理子会话」的感知层：没有它，主会话派发完就与子会话失联，
 * 只能靠用户转述。内容刻意做成逐行结构化文本 —— id 可被管理动作逐字引用，
 * 摘要按字符预算截断，保证每轮的固定成本可控。
 *
 * **空看板也必须带 `[child session board]` 标记**：系统提示用「输入里有没有这块看板」
 * 来区分主会话与子会话（没有 = 子会话 = 忽略编排指令，只做自己的任务）。
 * 首轮还没有任何子会话，若这里返回空串，主会话就会被误判成子会话而自己
 * 动手干活 —— 委派根本没机会发生，模型还「看起来一切正常」。
 */
/**
 * 看板投影里任务说明的预览上限（字符）。
 *
 * 任务书是模型写的，可能几千字符；`superSessions` 是**非 blocks 元数据**，
 * 随每次 snapshot / blockPatch 整份重发。webview 从不渲染这段正文（它只
 * 渲染标题 / 状态 / 分支 / 摘要），每轮把全文重新发一遍纯属带宽与内存浪费。
 * 投影里只留一句可追溯的摘要 + 子会话 `id`（追溯键）；**完整任务书仍留在
 * 管理器的记录里** —— 重试、PR 正文与归档都读那边，信息不丢。
 */
export const SUPER_BOARD_TASK_PREVIEW_MAX_CHARS = 200;

/**
 * 看板投影里诊断事件的条数上限。
 *
 * 诊断是追加式的（长跑任务能攒到几百条），而 `superSessions` 是**非 blocks
 * 元数据** —— 随每次 snapshot / blockPatch 整份重发。不在投影里裁剪，看板
 * 体积会被诊断数组撑爆。超出时保留**最近**的若干条（排查时最近的那几条才
 * 是关键）。
 */
export const SUPER_BOARD_DIAGNOSTICS_MAX_EVENTS = 20;

/**
 * 看板投影：任务书压成单行预览 + 诊断数组裁剪，其余字段原样。
 *
 * 只在需要裁剪时才换对象（短任务书 + 诊断未超限 → 原引用返回），调用点可以
 * 安全地把它当作每次投影的 mapper。末尾的 `…` 如实标记「这里还有被截掉的
 * 内容」，不装作全文都在。
 */
export function toSuperBoardSession(session: SuperSessionUi): SuperSessionUi {
  const task = session.task ?? "";
  const diagnostics = session.diagnostics ?? [];
  const clippedDiagnostics =
    diagnostics.length > SUPER_BOARD_DIAGNOSTICS_MAX_EVENTS
      ? diagnostics.slice(diagnostics.length - SUPER_BOARD_DIAGNOSTICS_MAX_EVENTS)
      : diagnostics;
  const taskClipped = task.length > SUPER_BOARD_TASK_PREVIEW_MAX_CHARS;
  const diagnosticsClipped = clippedDiagnostics.length !== diagnostics.length;
  // 结构化交接是可选字段：旧会话没有它时整条投影逐字节不变（向后兼容）；有它但
  // 数组超限时只截数组，保证看板快照不会被一个超长交接块撑爆。
  const clippedHandoff = session.handoff ? clipSuperHandoffForBoard(session.handoff) : undefined;
  const handoffClipped = clippedHandoff !== undefined && clippedHandoff !== session.handoff;
  if (!taskClipped && !diagnosticsClipped && !handoffClipped) return session;
  return {
    ...session,
    ...(taskClipped
      ? { task: `${task.slice(0, SUPER_BOARD_TASK_PREVIEW_MAX_CHARS - 1).trimEnd()}…` }
      : {}),
    ...(diagnosticsClipped ? { diagnostics: clippedDiagnostics } : {}),
    ...(handoffClipped && clippedHandoff ? { handoff: clippedHandoff } : {}),
  };
}

/**
 * 活跃子会话的精简行：字符预算吃紧时保留 id + 状态 + 短标题，丢掉 summary /
 * 分支 / 集成细节。`buildSuperDigest` 用它保证活跃 id 即使在上百个子会话的
 * 看板里也不会被 `… (N omitted)` 折叠 —— 主 Agent 从摘要里抄 id 去执行
 * cancel / answer，抄错 id 是实测故障（58 会话现场：活跃 id 恰好在尾部，
 * 被从尾部截断的旧实现折叠，于是 cancel 报 not-found）。
 */
function describeSuperSessionCompactLine(session: SuperSessionUi): string {
  const title = session.title.replace(/\s+/g, " ").trim();
  const shortTitle = title.length > 24 ? `${title.slice(0, 23)}…` : title;
  const suffix = `${session.queued && session.status === "preparing" ? " (queued)" : ""}${(session.attempts ?? 1) > 1 ? ` (attempt ${session.attempts})` : ""}`;
  return `- ${session.id} "${shortTitle}" ${SUPER_STATUS_LABEL[session.status]}${suffix}`;
}

export function buildSuperDigest(sessions: readonly SuperSessionUi[]): string {
  if (sessions.length === 0) {
    return (
      `${SUPER_BOARD_MARKER} ${SUPER_BOARD_LABEL_EN} (host-injected live status, not a user message. There are no child sessions right now.)` +
      `\n${SUPER_DIGEST_HINT}`
    );
  }
  const counts = summarizeSuperSessions(sessions);
  const header =
    `${SUPER_BOARD_MARKER} ${SUPER_BOARD_LABEL_EN} (host-injected live status, not a user message. ${counts.total} child session(s) in total: ` +
    `${counts.running} running, ${counts.awaiting} awaiting you, ${counts.done} completed, ` +
    `${counts.failed} failed, ${counts.cancelled} interrupted)`;
  const omittedNote = (count: number): string => `… (${count} more child session(s) omitted for budget — confirm with the user before acting on them)`;
  const render = (kept: readonly string[], omitted: number): string =>
    [
      header,
      ...kept,
      ...(omitted > 0 ? [omittedNote(omitted)] : []),
    ].join("\n") + SUPER_DIGEST_FOOTER;
  const fits = (kept: readonly string[], omitted: number): boolean =>
    render(kept, omitted).length <= SUPER_DIGEST_MAX_CHARS;

  // 活跃会话（preparing / running / awaiting_input）优先：它们才是主 Agent
  // 此刻要管理（中断 / 回答）的目标。先尝试全量详情；放不下就整组降级成
  // 精简行（保住 id），再不够才从尾部丢并如实计入 omitted。非活跃的历史
  // 会话排在后面，预算不足时先折叠它们。
  const active = sessions.filter((session) => !isTerminalSuperStatus(session.status));
  const inactive = sessions.filter((session) => isTerminalSuperStatus(session.status));
  let activeLines = active.map((session) => describeSuperSessionLine(session));
  if (!fits(activeLines, inactive.length)) {
    activeLines = active.map((session) => describeSuperSessionCompactLine(session));
  }
  let activeOmitted = 0;
  while (
    activeLines.length - activeOmitted > 0 &&
    !fits(
      activeLines.slice(0, activeLines.length - activeOmitted),
      inactive.length + activeOmitted,
    )
  ) {
    activeOmitted += 1;
  }
  const kept = activeLines.slice(0, activeLines.length - activeOmitted);
  // 终态条目：先尽量保留完整行（含结论摘要），放不下的**降级成精简行**
  // （id + 状态 + 短标题）继续填，只有两档都放不下才计入 omitted。
  //
  // 旧实现只对活跃行做降级，终态行放不下就整条丢弃 —— 实测 3 个已完成的
  // 子会话（结论各约 400 字符）第 3 个直接被折叠进「… (1 more omitted)」，
  // 主 Agent 既不知道它存在，也不会去核对 / 合并它的结论（用户报告「汇报
  // 在注入时以 omitted for budget 被省略」）。id 一旦折叠，主 Agent 连
  // cancel / answer / retry 都无从下手；保留精简行则至少能看见「有这么一个
  // 已完成的子会话」。
  const inactiveLines = inactive.map((session) => describeSuperSessionLine(session));
  const inactiveCompact = inactive.map((session) => describeSuperSessionCompactLine(session));
  /** 已保留的终态行（与 `inactive` 同下标），以及它是否已降级为精简行。 */
  const inactiveOut: string[] = [];
  const inactiveOutIndex: number[] = [];
  let skipped = 0;
  for (let i = 0; i < inactiveLines.length; i += 1) {
    // 剩余未处理条目一律按「会被省略」估算注记长度：注记本身占预算，
    // 已跳过的那些也要算进去，否则会一边塞行一边低估 omitted 文案。
    const omittedIfSkipped = skipped + (inactiveLines.length - i - 1);
    if (fits([...kept, ...inactiveOut, inactiveLines[i]!], activeOmitted + omittedIfSkipped)) {
      inactiveOut.push(inactiveLines[i]!);
      inactiveOutIndex.push(i);
      continue;
    }
    if (fits([...kept, ...inactiveOut, inactiveCompact[i]!], activeOmitted + omittedIfSkipped)) {
      inactiveOut.push(inactiveCompact[i]!);
      inactiveOutIndex.push(i);
      continue;
    }
    skipped += 1;
  }
  // 收尾裁剪：上面的估算偏保守（跳过的条目数可能比预想更多），再逐条回退
  // 直到真的放进预算，硬保证 ≤ 上限。回退时先尝试把完整行降级为精简行
  // （保住 id + 状态），只有连精简行都放不下才整条丢弃。
  let inactiveOmitted = inactiveLines.length - inactiveOut.length;
  while (
    inactiveOut.length > 0 &&
    !fits([...kept, ...inactiveOut], activeOmitted + inactiveOmitted)
  ) {
    const last = inactiveOut.length - 1;
    const compact = inactiveCompact[inactiveOutIndex[last]!]!;
    if (inactiveOut[last] !== compact && fits([...kept, ...inactiveOut.slice(0, last), compact], activeOmitted + inactiveOmitted)) {
      inactiveOut[last] = compact;
      continue;
    }
    inactiveOut.pop();
    inactiveOutIndex.pop();
    inactiveOmitted += 1;
  }
  return render([...kept, ...inactiveOut], activeOmitted + inactiveOmitted);
}

// ---------------------------------------------------------------------------
// 管理动作协议（super-agent-actions）
// ---------------------------------------------------------------------------

/** 一个动作块里最多执行多少个动作（防止一次输出引发动作风暴）。 */
export const MAX_SUPER_ACTIONS = 20;

export type SuperAction =
  | { action: "retry"; sessionId: string }
  | { action: "cancel"; sessionId: string }
  | {
      action: "cleanup";
      sessionId: string;
      /** 显式保留分支（默认：分支上有未合并提交时宿主自己也会保留）。 */
      keepBranch?: boolean;
    }
  | { action: "answer"; sessionId: string; answers: Record<string, string | string[]> };

export interface SuperActionScan {
  /** 解析成功的动作，按输出顺序（执行也按这个顺序）。 */
  actions: SuperAction[];
  /** 解析失败的块正文（宿主据此提示用户，不静默吞掉）。 */
  invalidBlocks: string[];
  /** 扫描结束位置（消费偏移，同一段文本不会被执行两次）。 */
  end: number;
  /**
   * 文本里至少出现过一次 `super-agent-actions` 围栏开栏。
   *
   * 宿主用它把「扫到围栏却零产出」的静默失败变成一条日志（不弹 toast）：
   * 围栏存在说明主会话确实下过指令，什么都没执行说明扫描把它丢了 —— 那正是
   * 「主会话发了合法围栏、宿主没执行且完全静默」这种故障的现场。
   */
  sawFence: boolean;
  /**
   * 扫描停在未闭合的围栏上（流式中间态，等后续 chunk 补齐）。
   *
   * 宿主据此区分「还在写」与「写完了却什么都没解析出来」：前者不该记日志
   * （下一帧就可能补齐），后者必须留痕。
   */
  pending: boolean;
  /**
   * 停在未闭合围栏上时，那段**没收完**的正文（截断到 {@link MAX_PENDING_BODY_CHARS}）。
   *
   * 宿主用它把「动作块没被执行」变成一条**有内容**的日志（不再是一句
   * 「扫到围栏却零动作」的空话）：回合都结束了还停在这里，说明这个动作块
   * 永远不会被执行 —— 旧实现对此完全静默。
   */
  pendingBody?: string;
}

/** pending 正文在日志里最多留多少字符。 */
export const MAX_PENDING_BODY_CHARS = 400;

/**
 * 动作围栏的扫描边界：下一个协议围栏开栏之前。
 *
 * 收栏只能在**本块的区域里**找。越过下一个 `super-agent*` 开栏的 ``` 属于后面
 * 那个块 —— 拿它收口会把后面那个块整段吞掉（`end` 越过一个尚未解析的合法
 * 围栏），宿主既不执行也不报错。真实故障就是这种形态：模型先写了一个漏收栏
 * 的动作围栏（或把载荷包在工具调用式标记里），紧接着又写了一个完整动作块，
 * 后者被前者的收栏搜索吃掉，两个块都静默丢失。
 */
function actionsFenceLimit(text: string, open: SuperDirectiveOpen): number {
  const next = findSuperFenceOpen(text, open.bodyStart, () => true);
  return next ? next.lineStart : text.length;
}

/**
 * 在「下一个协议围栏之前」解析一个动作围栏（收栏不会越界到后面的块）。
 *
 * `allowImplicitClose` **默认关闭**：围栏还没写完时不能提前执行（流式中间态
 * 的硬不变量 —— 见 `test/super-agent.test.ts`「未闭合的块不提前执行」）。
 * 只有在「后面确实还有一个完整协议围栏」时，调用方才确认这个开栏已经被模型
 * 放弃（漏了收栏），这时才按载荷收尾收口 —— 与委派侧的做法一致。
 *
 * 真实故障（2026-11-14）：主会话先发一个**漏收栏**的动作块，紧接着发一个委派
 * 块。动作块的收栏搜索被委派块的开栏截断（`actionsFenceLimit`），载荷写全却
 * 找不到收栏 → 判「未闭合」→ 扫描停在 pending → 动作永远不执行，且零日志零
 * 提示（用户重发一次才生效）。
 */
function resolveActionsFence(
  text: string,
  open: SuperDirectiveOpen,
  options?: { allowImplicitClose?: boolean },
): SuperDirectiveResolution {
  const limit = actionsFenceLimit(text, open);
  return resolveSuperDirectiveBlock(limit < text.length ? text.slice(0, limit) : text, open, {
    language: "super-agent-actions",
    ...(options?.allowImplicitClose === true ? { allowImplicitClose: true } : {}),
  });
}

/** 放弃围栏的探测上限（连续几个被放弃的开栏后面跟一个完整块时，也要能跳过去）。 */
const MAX_ABANDONED_FENCE_PROBES = 8;

/**
 * 这个开栏之后是否已经出现一个**完整**的协议围栏（任意 `super-agent*` 语言）。
 *
 * 是 → 当前这个开栏被模型放弃了（漏了收栏 / 只在工具调用式包裹里写了一半）：
 * 一个真正还在流式输出的围栏后面不可能已经有一个完整围栏，所以此时可以安全
 * 跳过它继续扫，而不是把扫描永久钉在这里。
 *
 * **放宽到「任意协议围栏」**（2026-11-14）：旧实现只认 `super-agent-actions`。
 * 动作块后面紧跟一个**委派**围栏时（模型漏收栏的真实形态），委派围栏不算数 →
 * 扫描被永久钉在 pending → 动作既不执行也不留任何痕迹（静默丢弃）。
 */
function hasLaterClosedSuperFence(text: string, open: SuperDirectiveOpen): boolean {
  let cursor = open.bodyStart;
  for (let probe = 0; probe < MAX_ABANDONED_FENCE_PROBES; probe++) {
    const next = findSuperFenceOpen(text, cursor, () => true);
    if (!next) return false;
    // 探测「后面那个围栏是不是真的完整」：动作围栏按动作侧的规则解析，其余
    // 按委派侧的规则解析（都不带隐式收口 —— 这里要的是「真的有收栏」）。
    const resolved =
      next.language === "super-agent-actions"
        ? resolveActionsFence(text, next)
        : resolveSuperDirectiveBlock(text, next, { language: next.language });
    if (resolved.kind === "closed") return true;
    cursor = next.bodyStart;
  }
  return false;
}

/**
 * 一个已闭合动作块实际能消费到哪里。
 *
 * **行首收栏不能整行算进已消费区间**：流式里行首的 ``` 既可能是收栏，也可能
 * 是下一帧才补齐语言的**开栏**（这一帧恰好断在 ` ``` ` 与 `super-agent-actions`
 * 之间）。把整行吃掉，等语言补齐时这个围栏就再也认不出来了 —— 实测就是这种
 * 分片把后面那个合法块整段吞掉（宿主零动作、零提示）。所以行首收栏只消费到
 * **该行行首**，下一帧从那里重扫：它若真是开栏就会被认出来；它若真是收栏，
 * 重扫只会多走一行（收栏行不是开栏，不产出任何东西，也不会重复执行 ——
 * 载荷已经在区间之外）。
 *
 * 紧贴载荷的收栏（`...}````）不存在这种歧义，照旧整段消费。
 */
function consumedEndOfClosedActionBlock(
  text: string,
  resolved: Extract<SuperDirectiveResolution, { kind: "closed" }>,
): number {
  const markerStart = resolved.bodyEnd;
  const lineStart = text.lastIndexOf("\n", markerStart - 1) + 1;
  const prefix = text.slice(lineStart, markerStart);
  // 收栏落在行首（最多 3 个空格缩进）→ 只消费到行首；否则是粘在载荷尾巴上的
  // 收栏，整段消费。
  return /^[ \t]{0,3}$/.test(prefix) ? lineStart : resolved.closeEnd;
}

/**
 * 从主 Agent 的回复文本里扫出管理动作块。
 *
 * 与委派指令同构：逐块解析、未闭合就停在开栏处等待后续 chunk、解析失败只
 * 记不入执行。刻意**静默忽略**「占位符 id」（模型把协议示例原样抄回来）：
 * 这种块不是错误，不该给用户弹警告。
 *
 * 不变量：`end` 只推进到「最后一个被成功解析 / 明确跳过的协议块结束处」，
 * 绝不越过一个尚未解析的合法围栏 —— 宿主把 `end` 当消费偏移，越过去就等于
 * 把那个块丢掉且不留任何痕迹。
 */
export function extractSuperActions(text: string, fromOffset = 0): SuperActionScan {
  const actions: SuperAction[] = [];
  const invalidBlocks: string[] = [];
  let end = fromOffset;
  let cursor = fromOffset;
  let sawFence = false;
  let pending = false;
  let pendingBody: string | undefined;

  while (cursor < text.length) {
    const open = findSuperFenceOpen(text, cursor, (language) => language === "super-agent-actions");
    if (!open) break;
    sawFence = true;
    let resolved = resolveActionsFence(text, open);
    if (resolved.kind === "unclosed") {
      // 后面已经有一个完整**协议**围栏（任意 super-agent* 语言）→ 这个开栏被
      // 模型放弃了（漏了收栏）：按载荷收尾收口照常执行 —— 一份写全了的动作
      // 不该因为漏写一个收栏被静默丢掉（真实故障 2026-11-14：动作块漏收栏 +
      // 紧跟一个委派块 → 旧实现判 pending → cancel 被静默丢弃）。
      //
      // 判据必须包含委派围栏：旧实现只认 `super-agent-actions`，委派围栏不算数
      // → 扫描被永久钉在 pending（动作既不执行也不留任何痕迹）。
      //
      // 反过来，**没有**后面的完整围栏时它就是流式中间态：围栏还没写完，
      // 不能提前执行半截动作（`test/super-agent.test.ts` 的硬不变量）。
      if (hasLaterClosedSuperFence(text, open)) {
        const implicit = resolveActionsFence(text, open, { allowImplicitClose: true });
        if (implicit.kind !== "closed") {
          // 载荷本身没写全 → 跳过这个被放弃的开栏继续扫（不推进 end：它本身
          // 没有被解析，消费偏移不能越过它身后的合法围栏）。
          cursor = open.bodyStart;
          continue;
        }
        resolved = implicit;
      } else {
        // 真的还在流式输出 —— 停在开栏处，等后续 chunk 补齐。
        pending = true;
        // 没收完的正文：宿主据此留痕（「动作块没被执行」必须有内容，不能是空话）。
        pendingBody = text
          .slice(open.bodyStart, Math.min(text.length, open.bodyStart + MAX_PENDING_BODY_CHARS))
          .trim();
        if (open.lineStart > end) end = open.lineStart;
        break;
      }
    }
    const parsed = parseActionBody(resolved.body);
    if (parsed === null) invalidBlocks.push(resolved.body);
    else actions.push(...parsed);
    const consumed = consumedEndOfClosedActionBlock(text, resolved);
    // 游标必须严格前进（收栏行回退到行首也不会退到开栏之前）。
    cursor = consumed > cursor ? consumed : open.bodyStart;
    if (consumed > end) end = consumed;
  }

  return {
    actions: actions.slice(0, MAX_SUPER_ACTIONS),
    invalidBlocks,
    end,
    sawFence,
    pending,
    ...(pendingBody ? { pendingBody } : {}),
  };
}

/** 解析动作块正文。null = 格式非法（要提示），[] = 合法但无可执行动作（静默）。 */
function parseActionBody(body: string): SuperAction[] | null {
  // 与派发通道同源：动作正文也走宽松修复（原始换行 / 尾逗号 / 非法转义），
  // 修不好才判非法。严格 JSON.parse 会让同一份脏 JSON「围栏能派发、动作却
  // 静默丢失」—— 两条通道的容错口径必须一致（复用 parseJsonLoose，不另写）。
  const loose = parseJsonLoose(body);
  if (!loose.ok) return null;
  const parsed = loose.value;
  const raw = Array.isArray(parsed)
    ? parsed
    : isRecord(parsed) && Array.isArray(parsed.actions)
      ? parsed.actions
      : null;
  if (!raw) return null;

  const out: SuperAction[] = [];
  for (const entry of raw) {
    if (!isRecord(entry)) continue;
    const action = typeof entry.action === "string" ? entry.action.trim() : "";
    const sessionId = typeof entry.sessionId === "string" ? entry.sessionId.trim() : "";
    // 占位符（`<id>` 之类）是文档示例被回显 —— 不是错误，静默跳过。
    if (!sessionId || isPlaceholderTask(sessionId)) continue;
    switch (action) {
      case "retry":
      case "cancel":
        out.push({ action, sessionId });
        break;
      case "cleanup":
        out.push(entry.keepBranch === true ? { action, sessionId, keepBranch: true } : { action, sessionId });
        break;
      case "answer": {
        const answers = parseActionAnswers(entry.answers);
        if (answers) out.push({ action, sessionId, answers });
        break;
      }
      default:
        break;
    }
  }
  return out;
}

function parseActionAnswers(raw: unknown): Record<string, string | string[]> | null {
  if (!isRecord(raw)) return null;
  const answers: Record<string, string | string[]> = {};
  for (const [key, value] of Object.entries(raw)) {
    const name = key.trim();
    if (!name) continue;
    if (typeof value === "string") answers[name] = value;
    else if (Array.isArray(value) && value.every((entry) => typeof entry === "string")) {
      answers[name] = value as string[];
    }
  }
  return Object.keys(answers).length > 0 ? answers : null;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

/**
 * Report 状态 → 英文短标签（模型面向：它只出现在发给主会话的汇报提示词里）。
 *
 * 词表与看板摘要的 `SUPER_STATUS_LABEL` 对齐（completed / interrupted /
 * waiting for the user），模型据此判断这个子会话是收尾了还是要人处理。
 */
export function superReportLabel(state: SuperReportState): string {
  switch (state) {
    case "progress":
      return "in progress";
    case "ready":
      return "completed";
    case "blocked":
      return "waiting for the user";
    case "failed":
      return "failed";
    case "dropped":
      return "interrupted";
  }
}

// ---------------------------------------------------------------------------
// 结构化交接（子会话 → 主会话 → 其他子会话）
// ---------------------------------------------------------------------------

/** 交接 fenced 代码块的语言标记（与 prompts/super-agent-task.md 的契约一致）。 */
export const SUPER_HANDOFF_FENCE_LANG = "super-handoff";

/** 解析后每个数组字段最多保留的条目数（防止恶意/超长块把归档撑爆）。 */
const SUPER_HANDOFF_MAX_ITEMS = 50;
/** 解析后单条文本最长字符数。 */
const SUPER_HANDOFF_MAX_ITEM_CHARS = 2000;

/**
 * 从子会话最终输出文本里提取 `super-handoff` fenced JSON 块（纯函数，绝不抛错）。
 *
 * 容错覆盖：
 *  - 合法块 → 解析成 {@link SuperHandoff}；
 *  - 字段缺省 / 类型不符 → 只取合法字段，缺的留空（不是错误）；
 *  - JSON 非法 / 解析结果不是对象 → 跳过该块；
 *  - 没有块 → `undefined`；
 *  - 多个块 → 取**最后一个**能解析出对象的（子会话可能在最终回复里重复输出）；
 *  - 块被其它文本包围 → 用逐行围栏匹配，正文中任意位置都能识别。
 *
 * 解析不出来一律返回 `undefined`，不抛出 —— 没有交接块是正常的（旧子会话 /
 * 没遵循契约），汇报链路必须照旧工作。JSON 用 {@link parseJsonLoose} 宽松解析，
 * 与委派块同一套「脏 JSON 先修补、修不好照样失败」纪律。
 */
export function parseSuperHandoff(text: string): SuperHandoff | undefined {
  if (typeof text !== "string" || text.length === 0) return undefined;
  // 开栏独占一行（允许 3 空格缩进与 ```super-handoff json 这类后缀），收栏独占一行。
  const fence = /^[ \t]{0,3}```[ \t]*super-handoff(?![\w-])[^\r\n]*\r?\n([\s\S]*?)^[ \t]{0,3}```[ \t]*$/gm;
  let result: SuperHandoff | undefined;
  for (const match of text.matchAll(fence)) {
    const parsed = parseJsonLoose(match[1] ?? "");
    // isRecord 只挡 null / 原始值，数组也算 object —— 这里额外排除，
    // 否则 `[1,2,3]` 会被当成一个「全字段缺省」的空交接。
    if (!parsed.ok || !isRecord(parsed.value) || Array.isArray(parsed.value)) continue;
    const raw = parsed.value;
    const handoff: SuperHandoff = {};
    if (typeof raw.summary === "string") {
      handoff.summary = raw.summary.slice(0, SUPER_HANDOFF_MAX_ITEM_CHARS);
    }
    for (const key of ["artifacts", "openItems", "decisions"] as const) {
      const value = raw[key];
      if (!Array.isArray(value)) continue;
      const items = value
        .filter((item): item is string => typeof item === "string")
        .slice(0, SUPER_HANDOFF_MAX_ITEMS)
        .map((item) => item.slice(0, SUPER_HANDOFF_MAX_ITEM_CHARS));
      if (items.length > 0) handoff[key] = items;
    }
    // 每个合法对象都覆盖前一个 —— 循环结束时留下最后一个合法块。
    result = handoff;
  }
  return result;
}

/** 汇报提示词里结构化交接的总字符上限（含标签，防止 token 膨胀）。 */
const SUPER_HANDOFF_PROMPT_MAX_CHARS = 1200;
const SUPER_HANDOFF_TRUNC_MARK = "…[truncated]";

/** 把结构化交接渲染进汇报提示词的单条子会话行（带上限与截断标注）。 */
function renderSuperHandoffForPrompt(handoff: SuperHandoff): string {
  const lines: string[] = [];
  if (handoff.summary) lines.push(`summary: ${handoff.summary}`);
  const list = (label: string, items: string[] | undefined): void => {
    if (items && items.length > 0) lines.push(`${label}: ${items.join(" | ")}`);
  };
  list("artifacts", handoff.artifacts);
  list("openItems", handoff.openItems);
  list("decisions", handoff.decisions);
  if (lines.length === 0) return "";
  let body = lines.join("; ");
  if (body.length > SUPER_HANDOFF_PROMPT_MAX_CHARS) {
    body = `${body.slice(0, SUPER_HANDOFF_PROMPT_MAX_CHARS - SUPER_HANDOFF_TRUNC_MARK.length)}${SUPER_HANDOFF_TRUNC_MARK}`;
  }
  return `\n   structured handoff: ${body}`;
}

/** 看板投影里交接数组的条目上限（看板快照随每次变更整份重发）。 */
export const SUPER_BOARD_HANDOFF_MAX_ITEMS = 20;

/** 裁剪交接数组到看板上限；没超限则原样返回同一引用。 */
function clipSuperHandoffForBoard(handoff: SuperHandoff): SuperHandoff {
  let changed = false;
  const next: SuperHandoff = { ...handoff };
  for (const key of ["artifacts", "openItems", "decisions"] as const) {
    const items = handoff[key];
    if (items && items.length > SUPER_BOARD_HANDOFF_MAX_ITEMS) {
      next[key] = items.slice(0, SUPER_BOARD_HANDOFF_MAX_ITEMS);
      changed = true;
    }
  }
  return changed ? next : handoff;
}

/**
 * 子会话汇报的提示词（宿主把它作为主会话的一次真实 prompt 发出去）。
 *
 * 不是「旁路注记」：主会话委派完往往本轮就结束了（子会话的寿命比这一轮长），
 * 这条提示词就是**把对话接上**的那一环。所以措辞必须明确：这是同一个任务的
 * 新回合，上一轮结束是正常的，现在应基于这些结果继续动手，而不是等用户再开口。
 *
 * **逐个即时汇报**（2026-11-12）：宿主在每个子会话进入终态时就交一次汇报，
 * 不再等同一批全部结束。`pendingCount` 是「仍在跑的子会话数」—— 它决定
 * 提示词的结尾：还有人在跑时**不能**让主会话现在就向用户做最终完整汇报
 * （后面还会有新的汇报回合，那时才是收尾的时候）。
 *
 * **正文是英文**：子会话跑的是同一份英文系统提示，汇报提示词是发给主会话
 * 的一次真实 prompt —— 中途翻语言会让模型读着别扭。协议标记
 * （`[child session status report]`）保持原样：宿主与模型约定用它识别「这是状态上报」。
 */
export function buildSuperReportPrompt(
  entries: SuperReportEntry[],
  options?: { pendingCount?: number; finalOverride?: boolean },
): string {
  if (entries.length === 0) return "";
  const pendingCount = Math.max(0, options?.pendingCount ?? 0);
  // QQ 迟到补发把 pendingCount>0 的汇报轮也标成 final 时，提示词必须同步改成
  // 「本次给最终汇报」，否则模型照 pendingNote 压制最终正文、标记与提示词矛盾。
  // 仅该路径显式传 true；普通汇报轮（包括非 QQ 的 super-agent）逐字节不变。
  const promptPendingCount = options?.finalOverride === true ? 0 : pendingCount;
  // 计数与用量复用看板同源的两个聚合函数（cancelled 单独计、不计入 failed；
  // 成本只有在每个产生了用量的会话都能算出单价时才给数值），让主会话在第一
  // 行就知道这一批的规模与开销，不必从逐条汇报里自己数。
  const sessions = entries.map((entry) => entry.session);
  const counts = summarizeSuperSessions(sessions);
  const usage = sumSuperUsage(sessions);
  const cost = usage.estimatedCost === null ? "" : ` · est. $${usage.estimatedCost.toFixed(4)}`;
  const summaryLine =
    `Batch summary: ${counts.total} total ` +
    `(${counts.done} completed, ${counts.failed} failed, ${counts.cancelled} cancelled, ` +
    `${counts.running} running, ${counts.awaiting} awaiting) · ` +
    `tokens ↑${usage.input} ↓${usage.output}${cost}.`;

  // 按 wave 分组渲染（没有声明波次的条目归 wave 0，见 groupSuperReportsByWave）。
  // 中间没有条目的波次（如只有 wave 0 / wave 2）不渲染空标题，避免噪音。
  // 每条汇报都带上 lastError.kind 简述：主会话据此判断要不要派「重试」任务，
  // terminal / blocked / interrupted 三类不会被误当成可重试的网络抖动。
  const waves = groupSuperReportsByWave(entries, (entry) => entry.session.wave);
  const lines: string[] = [];
  waves.forEach((waveEntries, wave) => {
    if (waveEntries.length === 0) return;
    lines.push(`Wave ${wave} (${waveEntries.length} child session(s)):`);
    for (const { session, report } of waveEntries) {
      const human = report.humanAction ? `\n   needs user action: ${report.humanAction}` : "";
      const integration = session.integration
        ? `\n   changes: ${superIntegrationLabelEn(session.integration)}${
            session.integration.detail ? ` (${session.integration.detail})` : ""
          }${session.integration.url ? ` ${session.integration.url}` : ""}`
        : "";
      const lastError = session.lastError
        ? ` [last error: ${session.lastError.kind}${
            session.lastError.message ? ` — ${session.lastError.message}` : ""
          }]`
        : "";
      const handoff = session.handoff ? renderSuperHandoffForPrompt(session.handoff) : "";
      lines.push(
        `- Child session #${session.id} "${session.title}" ${superReportLabel(report.state)}: ${report.summary}${human}${integration}${lastError}${handoff}`,
      );
    }
  });
  const head = [
    "[child session status report]",
    // 角色锚点：系统提示用「输入里有没有 [child session board]」区分主会话与子会话，而
    // 汇报回合**不再附加看板摘要**（那份额外开销约 1,000 tokens/回合，逐个
    // 即时汇报会按回合数线性叠加）。这里如实声明这是主会话才有的通道，避免
    // 主 Agent 因为看不到看板标记而把自己误判成子会话（那会让它放弃派发
    // 后续任务 —— 正是汇报回合要它做的事）。
    "You are the MAIN session — the one that dispatches child sessions. This report channel is delivered only to the main session; the child-session board snapshot is not repeated here because the reports below already carry that state.",
    "Below is the final state of the child sessions as observed by the host — this is not a user message, and not something you said earlier.",
    `These are the final states of the ${entries.length} child session(s) that just finished in this batch.`,
    summaryLine,
    ...lines,
    "",
  ];
  // 还有子会话在跑：这一轮不是收尾 —— 主会话要先把已经结束的结果消化掉，
  // 后续完成的孩子会由宿主继续汇报。
  const pendingNote =
    promptPendingCount > 0
      ? `${promptPendingCount} other child session(s) are still running; the host will keep reporting as they finish — process this batch first (if the user's original request still has genuine unfinished work, keep dispatching the necessary follow-up child sessions yourself — do not ask the user and do not wait for the user to nudge you; do not spin up another round of review / summary child sessions just because this batch ended; if the original request is complete and there is no new work, report this batch's results to the user and stop), do not wait for them, and do not give the user a final complete report yet.`
      : null;
  // 全部是「被中断」时不能照常催它继续：那是用户主动停的（看板中断 / 面板
  // 关闭），自动把任务重跑一遍会像是没听话。
  const allDropped = entries.every((entry) => entry.report.state === "dropped");
  if (allDropped) {
    // 智能体自己通过管理动作取消的子会话，宿主已另发一条动作回执明确告知
    // 结果（buildSuperActionReceiptPrompt）。这里若照旧说「用户喊停、要不要
    // 继续」会与那条回执自相矛盾（2026-11-23 实测）。只有整批 dropped 条目
    // 都归因为 "agent" 时才用取消口径；含 user / system 的批次维持原措辞。
    const allCancelledByAgent = entries.every(
      (entry) => entry.session.interruptedBy === "agent",
    );
    const droppedNote = allCancelledByAgent
      ? "These child sessions were **cancelled by you** through a child-session management action; the host already delivered an action receipt confirming the result — they did not fail, and the user did not stop them. Do not re-run them, and do not ask the user to decide whether to resume: just briefly confirm the cancellation and where it stopped, then move on."
      : "These child sessions were **interrupted** (the user stopped them, or the panel was closed at the time) — they did not fail. Do not re-run them automatically, and do not assume the work continues: briefly state where they stopped and what was left behind, then ask the user whether to continue.";
    return [
      ...head,
      droppedNote,
      ...(pendingNote ? [pendingNote] : []),
    ].join("\n");
  }
  return [
    ...head,
    "**This is a new turn of the same task.** It is normal that the previous turn ended right after you dispatched the child sessions — the host hands their results back to you as each one finishes. Continue from here; do not stop and wait for the user to speak again.",
    "Read the reports and decide: whether each child session met its goal, where its changes went (merged automatically / PR / branch kept), and whether anything is left open — the reported text is enough for that judgement, **review does not run in this session**. When a review is needed, write it as a task for a child session (\"run the tests / the type check / the build and report the real output\").",
    "Dispatch every follow-up step to a child session (review tasks, fix tasks, the steps that were left unfinished); do not run commands or edit files yourself. Dispatch those tasks directly — do not merely suggest them, and do not wait for the user to nudge you.",
    "Only when you genuinely cannot judge something, or when the user really has to make a decision, ask that one specific question; do not ask anything else.",
    ...(pendingNote
      ? [pendingNote]
      : [
          "Finally give the user one complete report: what each child session did, the conclusion, where the changes went, and any failures or remaining issues. Do not invent results that are not in the reports, and do not claim that you performed those changes yourself.",
        ]),
  ].join("\n");
}

// ---------------------------------------------------------------------------
// 「被改道用户消息」的补投提示词
// ---------------------------------------------------------------------------

/**
 * 构造「补投用户消息」提示词 —— 投给主会话的一次 hidden prompt。
 *
 * 背景（2026-11-15 用户实测）：主会话 streaming（含 laneBusy 窗口）时用户
 * 发出的消息，宿主会把整条消息改道派发给子会话。`sendPrompt` 当场 return
 * false，主会话既收不到 prompt、UI 也没有用户气泡；回合末的子会话汇报又明确
 * 「不是用户消息」，于是这条消息在主会话里永久丢失。宿主把它缓存下来，等本
 * 回合结束后用这段文本作为**下一回合**补投回主会话。
 *
 * 措辞必须如实：这是「用户在生成中发出的、已派发给子会话的消息」，不是
 * 子会话汇报、不是用户此前说过的话、也不是要重复派发的任务。
 *
 * **附件不伪造**：这里只列出调用方实际重新附上的附件（图片块 / 文件路径），
 * 原文照抄用户消息；`droppedByChild` 是子会话附件上限截断的数量（那些只没
 * 交给子会话，主会话这里仍全部带回），`missingCount` 是确实无法带回的附件
 * 数 —— 两者都如实写明，绝不假装某个附件存在。
 */
export function buildDelegatedUserTurnPrompt(input: {
  text: string;
  images: readonly { mimeType: string }[];
  /** 每张图片的说明，与 `images` 同下标；缺失/短数组按「无说明」处理。 */
  imageCaptions?: readonly string[];
  files: readonly { name: string; path: string }[];
  /** 超过子会话附件上限、未被交给子会话的数量。 */
  droppedByChild?: number;
  /** 确实无法随补投带回的附件数量。 */
  missingCount?: number;
}): string {
  const lines = [
    "[redelivered user message]",
    "This is a message the USER typed while the main session was generating. Because the main session was busy, the host dispatched it as a child session (it is already being handled there), so the main session never received it and no user bubble was recorded. The host is now backfilling it into your context as a fresh hidden turn.",
    "This is NOT a child-session status report, NOT something you said earlier, and NOT a new instruction to dispatch the same message to a child session again. Read it as the user's own words and continue the task; dispatch only genuinely new follow-up work to child sessions, as usual.",
    "",
    "用户原文 / User message (verbatim):",
    input.text,
  ];
  const attachments: string[] = [];
  if (input.images.length > 0) {
    // 有说明时逐图列出（按顺序），让模型能对上用户指的那一张；没有说明时
    // 保留原来的计数行，不伪造内容。
    const described = input.images.map((_, index) => (input.imageCaptions?.[index] ?? "").trim());
    if (described.some(Boolean)) {
      attachments.push(
        `- ${input.images.length} image attachment(s) re-attached below as inline image blocks, in this order:`,
        ...described.map((caption, index) => `  ${index + 1}. ${caption || "（无说明）"}`),
      );
    } else {
      attachments.push(`- ${input.images.length} image attachment(s) re-attached below as inline image blocks.`);
    }
  }
  for (const file of input.files) {
    attachments.push(`- file: ${file.name} → ${file.path}`);
  }
  if (attachments.length > 0) {
    lines.push(
      "",
      "附件 / Attachments re-attached to THIS turn (originals, not re-created or summarised):",
      ...attachments,
    );
  }
  const missing = Math.max(0, Math.trunc(input.missingCount ?? 0));
  if (missing > 0) {
    lines.push(
      "",
      `Note: ${missing} attachment(s) could not be brought back with this replay. There are no image blocks or file paths for them below in this turn; do not assume they exist.`,
    );
  }
  const dropped = Math.max(0, Math.trunc(input.droppedByChild ?? 0));
  if (dropped > 0) {
    lines.push(
      "",
      `Note: ${dropped} of these attachments exceeded the child session carry limit and were not handed to the child session (the list above is the complete set of originals re-attached to the main session).`,
    );
  }
  return lines.join("\n");
}

// ---------------------------------------------------------------------------
// 「子会话动作回执」提示词
// ---------------------------------------------------------------------------

/**
 * 一次子会话管理动作的执行结果（回执用）。
 *
 * `ok` 的口径是「**意图是否达成**」，不是「宿主有没有真的动过手」：
 * 对一个**已经是终态**的子会话再发一次 cancel，宿主什么都不用做，意图已经
 * 达成 —— 那是幂等重复，**不算未生效**。只有「目标根本不存在」或「状态不适用」
 * 才是真的没生效。
 */
export interface SuperActionReceipt {
  /** 动作种类。 */
  action: "retry" | "cancel" | "cleanup" | "answer";
  /** 目标子会话 id。 */
  sessionId: string;
  /** 意图是否达成。 */
  ok: boolean;
  /** 结果分类（给主会话看的机器可读口径）。 */
  reason: "applied" | "already-terminal" | "not-found" | "not-applicable";
  /** 补充说明（英文，短句）。 */
  detail?: string;
}

/** 动作种类的英文短标签（模型面向）。 */
const SUPER_ACTION_LABEL_EN: Record<SuperActionReceipt["action"], string> = {
  retry: "retry",
  cancel: "cancel",
  cleanup: "cleanup",
  answer: "answer",
};

/**
 * 构造「动作回执」提示词 —— 投给主会话的一次 hidden prompt。
 *
 * **为什么要回执**：主会话的看板摘要是**每轮开篇冻结**的，同一轮里它看不到
 * 自己刚发的动作有没有生效 —— 于是它会**重复发同一个动作**（真实故障：cancel
 * 了一个已经结束的子会话，主会话以为没生效，又发一次）。回执把结果直接送回
 * 主会话的上下文，让它当场知道「这次生效了，别再发」。
 *
 * **正文是英文**：与子会话汇报提示词同款约定（子会话跑的是同一份英文系统提示）。
 * 协议标记（`[child session action receipt]`）保持原样：宿主与模型约定用它识别「这是回执」。
 */
export function buildSuperActionReceiptPrompt(
  receipts: readonly SuperActionReceipt[],
  /** 已并入本回执的 agent-cancel dropped 汇报（方案 B：不再另起汇报轮）。 */
  mergedReports: readonly SuperReportEntry[] = [],
): string {
  if (receipts.length === 0) return "";
  const lines = receipts.map((receipt) => {
    const outcome =
      receipt.reason === "applied"
        ? "applied"
        : receipt.reason === "already-terminal"
          ? "already applied (idempotent) — the child session was already finished, so there was nothing left to stop"
          : receipt.reason === "not-found"
            ? "NOT applied — no such child session (it may have been cleaned up already)"
            : "NOT applied — the child session is not in a state where this action applies";
    const detail = receipt.detail ? ` (${receipt.detail})` : "";
    return `- ${SUPER_ACTION_LABEL_EN[receipt.action]} child session #${receipt.sessionId}: ${outcome}${detail}`;
  });
  const mergedLines = mergedReports.map(({ session, report }) => {
    const summary = report.summary.trim() || (session.summary ?? "").trim() || (session.error ?? "").trim();
    const where = summary ? ` — where it stopped: ${summary}` : "";
    return `- Child session #${session.id} "${session.title}" ${superReportLabel(report.state)} (cancelled by you)${where}`;
  });
  return [
    "[child session action receipt]",
    "The host executed the child-session management actions from your previous message. This is not a user message, and it is not something you said earlier.",
    ...lines,
    ...(mergedLines.length > 0
      ? [
          "",
          "[Cancelled child-session state — merged into this receipt]",
          "The final states below are delivered together with this action receipt. The host will NOT send a separate status-report turn for these cancellations — this is the ONLY host turn for them.",
          ...mergedLines,
          "Acknowledge the applied cancellation and where it stopped together, briefly, then move on. Do not re-run these child sessions, do not ask the user whether to resume, and do not answer this state in a later separate turn.",
        ]
      : []),
    "",
    "Actions reported as applied — including idempotent repeats of an already-finished child session — must NOT be sent again: repeating them cannot change the outcome and only wastes a turn.",
    "For an action that was NOT applied, check the board for the current child-session ids and send a corrected action instead of repeating the same one.",
  ].join("\n");
}

// ---------------------------------------------------------------------------
// 「让智能体合并」的请求文本
// ---------------------------------------------------------------------------

/**
 * 「让智能体合并」的任务书文本。
 *
 * **这段文本是写给子会话的，不是写给主会话的**：它会被宿主放进一个
 * `super-agent` 委派块的 task 字段，派给一个专职合并的子会话执行。
 * 主会话只负责派发与汇报，不碰 git。
 *
 * 那个子会话必须能触达**主仓工作区**（隔离种类 `repo`）：合并只能在主仓
 * 工作区发生 —— 在别的 worktree 里 merge 出来的结果落不到主仓当前分支上，
 * 等于白做。这正是 `SuperIsolationKind` 里有 `repo` 这一档的原因。
 *
 * 两条触发路径共用同一段执行步骤，**开头措辞不同**：
 *  - 自动（`auto: true`）：宿主在子会话完成后发现改动没能自动合并，于是自动
 *    请智能体合并 —— 这时不能说「用户在看板点击了」（用户并没有点）。
 *  - 手动：用户在看板上点了「让智能体合并」。
 *
 * 提示词刻意写死边界与安全阀：这是对一条执行类任务的硬约束，不是让模型
 * 自由发挥 —— 不推送、不 rebase、不删分支、不切分支、不碰无关文件；冲突
 * 解决不了就 `git merge --abort`，绝不能把仓库留在半合并状态。
 *
 * **正文是英文**：合并子会话跑的是同一份英文系统提示，任务书里混中文会让
 * 模型读着别扭。协议标记（`[merge task]`）保持原样 —— 它是宿主与模型约定的
 * 「这是一条合并任务书」标识。
 */
export function buildSuperMergeRequestPrompt(
  session: SuperSessionUi,
  options?: { auto?: boolean; reason?: string },
): string {
  const branch = session.isolation.branch ?? "";
  const reason = options?.reason?.trim();
  if (!branch) {
    // 没有自己的分支就没有可合并的目标 —— 如实说清楚，别让执行者对着
    // 一个空的 `git merge --no-ff` 猜。
    return [
      "[merge task]",
      `The child session "${session.title}" has no branch of its own (isolation: ${superIsolationLabelEn(session.isolation)}), so there is nothing to merge.`,
      "Do not run any git command and do not modify any file — just report faithfully that this child session has no mergeable branch.",
    ].join("\n");
  }
  const lead = options?.auto
    ? `The changes of child session "${session.title}" could not be merged automatically into the current branch of the main repository${reason ? ` (${reason})` : ""}. Merge its branch ${branch} into the current branch of the main repository.`
    : `The user clicked "Let the agent merge" on the board: merge the branch ${branch} of child session "${session.title}" into the current branch of the main repository.`;
  return [
    "[merge task]",
    lead,
    "Working directory: the root of the main repository workspace (your current working directory) — a merge can only happen in the main repository workspace.",
    `The changes on branch ${branch} are already committed; you do not need to switch branches, and you do not need to work inside the child session's working directory.`,
    "Steps:",
    "1. Run `git status` first to check the state of the main repository workspace (uncommitted changes? already in the middle of a merge/rebase?);",
    `2. Run \`git merge --no-ff ${branch}\` (keep the merge commit);`,
    "3. If conflicts appear, read each conflicting file and judge the intent of both sides by the code itself; when resolving, keep both sides' changes — never discard one side — then complete the merge commit;",
    "4. After the merge, confirm the result with `git log --oneline -3` and `git status`.",
    "Hard boundaries (do not cross them):",
    "- do not push, do not rebase, do not delete branches, do not switch branches;",
    "- do not modify files unrelated to this merge;",
    "- do not touch the user's other uncommitted changes.",
    "Safety valve: if a conflict cannot be resolved reliably (you cannot tell which side is right, or it needs a user decision), run `git merge --abort` to undo the merge and explain why — never leave the repository half-merged.",
    "Finally report faithfully: the merge commit (hash and title), the list of changed files, the conflicts you hit and how you handled each one; if the merge failed, explain the failure and the state of the repository at that moment.",
  ].join("\n");
}

/**
 * 宿主观察到子会话进入某状态时，推导出的 Report。
 *
 * v1 没有内核级 report 工具（那需要改 fork bundle），所以汇报完全由宿主
 * 观察到的生命周期事件推导 —— 摘要取子会话最后的助手文本。
 */
export function reportForSession(
  session: SuperSessionUi,
  at: number,
  fallbackSummary: string,
): SuperReport | null {
  switch (session.status) {
    case "completed":
      return { state: "ready", summary: session.summary ?? fallbackSummary, at };
    case "failed":
      return { state: "failed", summary: session.error ?? fallbackSummary, at };
    case "cancelled":
      return { state: "dropped", summary: session.summary ?? "interrupted", at };
    case "awaiting_input":
      return session.pending
        ? {
            state: "blocked",
            summary: describePending(session.pending),
            at,
            humanAction: describePending(session.pending),
          }
        : null;
    case "preparing":
    case "running":
      return null;
    default: {
      // 穷尽检查：新增 SuperStatus 成员而漏改此映射时，编译期即报错。
      const exhaustive: never = session.status;
      void exhaustive;
      return null;
    }
  }
}

// ---------------------------------------------------------------------------
// 协议块的转录投影（webview 渲染用）
// ---------------------------------------------------------------------------
//
// 主 Agent 把委派 / 管理动作写成 ```super-agent / ```super-agent-actions 围栏，
// 或者写成**工具调用式**载荷（实测各家模型写法不一：`<｜DSML｜tool-super-agent>`、
// `<tool_call>`、以及「`super-agent:` + ```json 围栏」）。宿主侧的扫描派发
// （`extractSuperDirectives` / `extractSuperActions`）与这里的渲染投影是**同一个
// 协议的两个读者**：这里只决定转录里显示成什么，不参与派发，也不改变任何宿主状态。
//
// **两条判定链必须与宿主逐字同源**（围栏走 `resolveSuperDirectiveBlock`，工具调用式
// 走 `findToolStylePayloads`）：只认围栏的渲染侧遇到工具调用式载荷时切不出卡片，
// 于是「宿主已经派发、转录仍是一堵 JSON 墙」（用户实测截图 2026-11-12 —— 看板上有
// 「等待子会话汇报」，转录里却看不到委派卡）。
//
// 流式策略：载荷收全之前**不**渲染任务卡（半截 JSON 解析必然失败，闪成「解析
// 失败」比什么都糟），但也**绝不**把半截围栏交回 Markdown —— 主 Agent 写一份长
// 任务书要几十秒，那段时间用户盯着的就是一堵原始 JSON（任务书越长盯得越久）。
// 未收全时切一个 `pending` 段，转录渲染成「正在编写任务书…」占位卡：
// ① 占位卡只说明「还在写」，**不展示任何载荷原文**，也**不宣称已派发**（宿主
//    同样要等收栏才派发，此刻确实还没派）；
// ② 开栏行（`region.start` 就是开栏行行首）与半截载荷都不进文本段，否则
//    Markdown 会再开一个代码块，绕回那堵 JSON 墙；
// ③ 收栏后下一次调用切成真卡片 —— 占位卡跃变为任务卡的瞬间，与宿主派发同刻。

export interface SuperDirectiveTask {
  title: string;
  task: string;
  attachments: string[];
  /**
   * 任务稳定标识（派发事实）。
   *
   * 只有**从宿主解析结果（`SuperTaskSpec`）映射出来的**任务才带这组调度字段；
   * 严格解析失败时的容错预览（`salvaged`）可能缺省 —— 那是「模型写了什么」的
   * 降级展示，不是「已经排期」的事实，渲染侧不要据此宣称依赖已生效。
   */
  id?: string;
  /** 依赖的任务标识（派发事实）。 */
  dependsOn?: string[];
  /** 声明的批次号（1 基，派发事实）。 */
  batch?: number;
  /** 由依赖 / 批次算出的波次序号（0 基，派发事实）。 */
  wave?: number;
}

export interface SuperDirectiveAction {
  /** 原样动作名（retry / cancel / cleanup / answer / 未知）。 */
  action: string;
  sessionId: string;
  /**
   * 目标子会话的人可读标题（宿主在构造动作记录时用 super-session 记录回填）。
   *
   * 操作卡据此显示「标题（id）」而不是裸 id —— 用户第一眼就能看出针对的是
   * 哪个子会话。取不到（记录已清理 / 围栏文本解析没有 session 上下文）时必须
   * 留空，渲染侧优雅退回只显示 id，不要伪造占位符。
   */
  title?: string;
  /** `cleanup` 显式要求保留分支。 */
  keepBranch?: boolean;
  /** `answer` 动作携带的回答条数。 */
  answerCount?: number;
}

/** 无法结构化展示时的原因码（文案在 webview 侧翻译，shared 保持语言中立）。 */
export type SuperDirectiveRawReason =
  | "invalid_json"
  | "missing_tasks"
  | "empty_tasks"
  | "missing_actions"
  | "empty_actions"
  | "unknown_language";

export type SuperDirectiveDisplay =
  | {
      kind: "tasks";
      tasks: SuperDirectiveTask[];
      /**
       * 这些任务书是从**无法完整解析**的载荷里容错拆出来的。
       *
       * **容错拆出 ≠ 已派发**：宿主对同一段载荷走的是严格解析（`parseDirectiveBody`），
       * 失败即进 `invalidBlocks` 并提示用户，绝不会据此开启子会话。渲染侧拿到
       * `salvaged: true` 时只能把它当「可读的降级预览」，不要显示成「已派发」。
       */
      salvaged?: boolean;
    }
  | { kind: "actions"; actions: SuperDirectiveAction[] }
  /** 非法 JSON / 未知形状 / 未知语言：卡片只显示语言与长度，不回灌整段原文。 */
  | { kind: "raw"; reason: SuperDirectiveRawReason };

export type SuperDirectiveSegment =
  | { kind: "text"; text: string }
  | {
      kind: "directive";
      /** 围栏语言（`super-agent` / `super-agent-actions` / 同前缀的其它语言）；
       *  工具调用式载荷固定报协议标记 `super-agent`（它没有围栏语言）。 */
      language: string;
      /** 协议块原文：围栏含开栏与收栏行；工具调用式含包裹标记与紧随的收栏行。 */
      raw: string;
      display: SuperDirectiveDisplay;
    }
  | {
      /**
       * 围栏已开栏、载荷还没收全（流式中间态）。
       *
       * 只带围栏语言，**刻意不携带任何载荷原文** —— 半截 JSON 对用户没有信息量，
       * 转录把它渲染成「正在编写任务书…」占位卡。它明确**不是**「已派发」：
       * 宿主也要等收栏才派发，收栏后这个段才会变成 `directive`。
       */
      kind: "pending";
      language: string;
    };

/**
 * 转录里识别协议块的快速探测串（避免每帧逐行扫描长回答）。
 *
 * 探测的是**协议标记本身**而不是 ` ```super-agent `：工具调用式写法（`<｜DSML｜tool-
 * super-agent>`、`super-agent:` + ```json）没有围栏前缀，只探测围栏串会让整段扫描
 * 被跳过 —— 卡片就永远出不来。扫描本身仍是精确判定，探测只是省掉无标记文本的开销。
 */
const SUPER_RENDER_PROBE = /super-agent/i;

/** 包裹标记里可以连同载荷一起吞掉的字符（不含空白、中文与散文标点）。 */
const WRAPPER_CHAR = /[`<>|｜\-_/A-Za-z0-9]/;

/**
 * 工具调用式载荷的卡片起始偏移：把紧贴标记的包裹标记（`<｜DSML｜tool-`、行首的 ``` ）
 * 一并纳入，否则转录里会留下一截 `<｜DSML｜tool-` 这样的残字。
 *
 * 散文一律留在文本段里 —— 模型写在标记前面的那句话是真给用户读的，不能吞。
 * 「紧贴标记的一串拉丁词」不算包裹（`我会用 super-agent 委派` 里的 `用` 不是标记），
 * 只有以 `<` / ``` 开头、或含 `tool` 的紧邻片段才当包裹处理。
 */
function toolStyleRegionStart(text: string, marker: number): number {
  let i = marker;
  while (i > 0 && WRAPPER_CHAR.test(text.charAt(i - 1))) i--;
  if (i === marker) return marker;
  const prefix = text.slice(i, marker);
  if (prefix.startsWith("<") || prefix.startsWith("`") || prefix.includes("tool")) return i;
  return marker;
}

/**
 * 工具调用式载荷的卡片结束偏移：载荷后面紧跟一行独占的 ``` 收栏（模型把载荷裹在
 * ```json 里）或包裹标记的收尾（`</tool-super-agent>`）时把它一并纳入 —— 留在外面
 * 就是一行孤零零的 ```，Markdown 会拿它去裹后面的正文。
 */
function toolStyleRegionEnd(text: string, payloadEnd: number): number {
  // 载荷与紧随的收栏行之间可能夹着换行（```json 块的结尾就是「}\n```」）。
  let i = payloadEnd;
  while (i < text.length && (text.charAt(i) === "\n" || text.charAt(i) === "\r")) i++;
  const lineEnd = text.indexOf("\n", i);
  const line = text.slice(i, lineEnd === -1 ? text.length : lineEnd).replace(/\r$/, "");
  if (FENCE_CLOSE.test(line) || /^<\/?[A-Za-z0-9_|｜\-/]+>$/.test(line)) {
    return lineEnd === -1 ? text.length : lineEnd + 1;
  }
  return payloadEnd;
}

/**
 * 宿主解析出的任务 → 卡片可展示的任务书（附件取展示名 + 调度事实）。
 *
 * 展示**必须**从宿主解析结果映射，而不是再松散解析一遍原始 JSON —— 后者会
 * 出现「卡片上有 dependsOn，宿主却没把它排进波次」的两套事实。
 */
function tasksFromSpecs(tasks: SuperTaskSpec[]): SuperDirectiveDisplay {
  const plan = planSuperWaves(tasks);
  return {
    kind: "tasks",
    tasks: tasks.map((task) => {
      const wave = plan.taskWave[superTaskKey(task)];
      return {
        title: task.title,
        task: task.task,
        attachments: (task.attachments ?? []).map((attachment) => attachment.name),
        ...(task.id ? { id: task.id } : {}),
        ...(task.dependsOn ? { dependsOn: task.dependsOn } : {}),
        ...(task.batch !== undefined ? { batch: task.batch } : {}),
        ...(wave !== undefined ? { wave } : {}),
      };
    }),
  };
}

/**
 * 容错展示：严格解析不出结构时，尽力把任务书拆出来给用户看。
 *
 * 拆不出返回 null —— 调用方按原有的 raw 原因码降级，语义与改动前一致。
 * 拆出来的一律带 `salvaged: true`：这是**可读的降级**，不代表宿主已经派发
 * （宿主对同一段走严格解析，失败会进 invalidBlocks）。
 */
function salvageTaskDisplay(body: string): SuperDirectiveDisplay | null {
  const tasks = salvageSuperTasks(body);
  if (tasks.length === 0) return null;
  return { kind: "tasks", tasks, salvaged: true };
}

/** 围栏正文 → 卡片可展示的结构；解析不出预期形状时退化为 raw 原因码。 */
function describeSuperDirective(language: string, body: string): SuperDirectiveDisplay {
  const parsed = parseJsonLoose(body);
  if (!parsed.ok) {
    return (language === "super-agent" ? salvageTaskDisplay(body) : null) ?? {
      kind: "raw",
      reason: "invalid_json",
    };
  }
  const value = parsed.value;

  if (language === "super-agent") {
    let rawTasks: unknown[] | null = null;
    if (Array.isArray(value)) rawTasks = value;
    else if (isRecord(value) && Array.isArray(value.tasks)) rawTasks = value.tasks;
    if (!rawTasks) {
      return salvageTaskDisplay(body) ?? { kind: "raw", reason: "missing_tasks" };
    }
    const tasks: SuperDirectiveTask[] = [];
    for (const entry of rawTasks) {
      if (!isRecord(entry)) continue;
      const task = typeof entry.task === "string" ? entry.task.trim() : "";
      const rawTitle = typeof entry.title === "string" ? entry.title.trim() : "";
      // 只有标题没有正文的条目不是可派发的任务（宿主也会跳过），但既然模型写
      // 了出来，转录里还是显示这一行标题。
      if (!task && !rawTitle) continue;
      // 缺 / 占位 title 用明确占位，绝不拿 task 首行顶到标题位（用户实测 bug）。
      const displayTitle =
        rawTitle && !isPlaceholderTask(rawTitle) ? normalizeSuperTitle(rawTitle) : SUPER_UNTITLED_TASK;
      tasks.push({
        title: displayTitle,
        task: task || rawTitle,
        attachments: parseDirectiveAttachments(entry.attachments).map((attachment) => attachment.name),
      });
    }
    if (tasks.length > 0) return { kind: "tasks", tasks };
    return salvageTaskDisplay(body) ?? { kind: "raw", reason: "empty_tasks" };
  }

  if (language === "super-agent-actions") {
    let rawActions: unknown[] | null = null;
    if (Array.isArray(value)) rawActions = value;
    else if (isRecord(value) && Array.isArray(value.actions)) rawActions = value.actions;
    if (!rawActions) return { kind: "raw", reason: "missing_actions" };
    const actions: SuperDirectiveAction[] = [];
    for (const entry of rawActions) {
      if (!isRecord(entry)) continue;
      const action = typeof entry.action === "string" ? entry.action.trim() : "";
      const sessionId = typeof entry.sessionId === "string" ? entry.sessionId.trim() : "";
      if (!action && !sessionId) continue;
      const answers = parseActionAnswers(entry.answers);
      actions.push({
        action: action || "unknown",
        sessionId,
        ...(entry.keepBranch === true ? { keepBranch: true } : {}),
        ...(answers ? { answerCount: Object.keys(answers).length } : {}),
      });
    }
    return actions.length > 0 ? { kind: "actions", actions } : { kind: "raw", reason: "empty_actions" };
  }

  return { kind: "raw", reason: "unknown_language" };
}

/**
 * 把一段助手文本切成「普通文本段 + 协议块段」。
 *
 * 协议块区域由 {@link findSuperProtocolRegions} 找出 —— 与宿主派发
 * （{@link extractSuperDirectives}）**同一个函数**，两条判定链不可能再分叉：
 *  - 围栏：独占一行的 ```super-agent / ```super-agent-<name>，收栏由
 *    `resolveSuperDirectiveBlock` 按 JSON 结构定位；
 *  - 工具调用式载荷：标记 + 不远处的 JSON，卡片边界把包裹标记与紧随的收栏行
 *    一并吞掉（{@link toolStyleRegionStart} / {@link toolStyleRegionEnd}）。
 *
 * 围栏之外的内容原样保留给 Markdown。未闭合的围栏切出一个 `pending` 段：
 * `region.start` 就是开栏行行首，所以开栏行与已写出的半截载荷都不进文本段
 * （否则 Markdown 会再开一个代码块，用户盯着一堵原始 JSON），占位卡由转录渲染；
 * 收栏后下一次调用才切成卡片 —— 与宿主「等收栏才派发」在同一时刻切换。工具
 * 调用式载荷仍保持原行为：JSON 没收全就不切，整段留在文本段里。
 */
export function splitSuperDirectiveSegments(text: string): SuperDirectiveSegment[] {
  if (!SUPER_RENDER_PROBE.test(text)) return text ? [{ kind: "text", text }] : [];
  const segments: SuperDirectiveSegment[] = [];
  let textStart = 0;
  for (const region of findSuperProtocolRegions(text)) {
    if (region.pending) {
      // 围栏已开栏、载荷没收全（流式中间态）：正文到此为止。
      //
      // 开栏行（`region.start` = `open.lineStart`）与半截载荷都不进文本段 ——
      // 留在文本段里 Markdown 会再开一个代码块，用户就盯着一堵原始 JSON（任务书
      // 越长盯得越久）。改切一个 pending 段，渲染成「正在编写任务书…」占位卡；
      // 占位卡不展示载荷，也不宣称已派发。
      if (region.start > textStart) {
        segments.push({ kind: "text", text: text.slice(textStart, region.start) });
      }
      segments.push({ kind: "pending", language: region.language });
      return segments;
    }
    // 工具调用式载荷的卡片边界要把包裹标记与紧随的收栏行一并吞掉。
    const start = region.language === TOOL_STYLE_MARKER ? toolStyleRegionStart(text, region.start) : region.start;
    const end = region.language === TOOL_STYLE_MARKER ? toolStyleRegionEnd(text, region.end) : region.end;
    if (start > textStart) segments.push({ kind: "text", text: text.slice(textStart, start) });
    segments.push({
      kind: "directive",
      language: region.language,
      raw: text.slice(start, end),
      display:
        region.language === TOOL_STYLE_MARKER
          ? // 宿主派发出来的任务照原样展示（不带容错标记）；宿主没派发的载荷走
            // describeSuperDirective 的降级路径（容错拆出 / 原始协议块）。
            region.tasks
            ? tasksFromSpecs(region.tasks)
            : describeSuperDirective(TOOL_STYLE_MARKER, region.body)
          : describeSuperDirective(region.language, region.body),
    });
    textStart = end;
  }

  const rest = text.slice(textStart);
  if (rest) segments.push({ kind: "text", text: rest });
  return segments;
}

