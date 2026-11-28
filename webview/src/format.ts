/**
 * Webview-only formatting helpers — pure string projections shared by cards
 * that used to hand-roll the same expression. Keeping them in one module means
 * the token / cost / time / label strings cannot drift between panels.
 *
 * When moving a call site here, preserve its output bytes verbatim: the t()
 * keys are Chinese source strings, so a "tidied" label would silently miss
 * the locale dictionary.
 */
import type {
  AssetKind,
  AssetScope,
  McpServerStatusView,
  MemoryScope,
  TurnChangeUi,
} from "../../shared/messages";
import type { SuperSessionUi } from "../../shared/super-agent";
import type { SuperBoardFailureKind } from "../../shared/super-board";
import { t } from "./i18n";

/** Compact token count (1234 → "1.2k") for context-length chips. */
export function fmtTokens(n: number): string {
  return n >= 1000 ? `${(n / 1000).toFixed(1).replace(/\.0$/, "")}k` : String(n);
}

/** USD estimate: sub-cent figures keep 4 decimals, everything else 2. */
export function formatCost(usd: number): string {
  if (usd > 0 && usd < 0.01) return `$${usd.toFixed(4)}`;
  return `$${usd.toFixed(2)}`;
}

/** Detail/total precision: four decimals until the figure reaches a dollar. */
export function formatCostPrecise(usd: number): string {
  if (usd > 0 && usd < 1) return `$${usd.toFixed(4)}`;
  return `$${usd.toFixed(2)}`;
}

/** Localised timestamp; an em dash stands in for absent / invalid values. */
export function formatTime(ms: number | null): string {
  if (!ms) return "—";
  try {
    return new Date(ms).toLocaleString();
  } catch {
    return "—";
  }
}

/**
 * Scope label shared by the memory and asset pages. `long` selects the memory
 * page's 「全局记忆 / 项目记忆」 wording; the short default keeps the asset
 * page's 「全局 / 项目」. Both spellings are distinct i18n keys on purpose.
 */
export function scopeLabel(scope: MemoryScope | AssetScope, long = false): string {
  if (long) return scope === "global" ? t("全局记忆") : t("项目记忆");
  return scope === "global" ? t("全局") : t("项目");
}

/** Asset kind labels. */
export function assetKindLabel(kind: AssetKind): string {
  switch (kind) {
    case "command": return t("命令");
    case "agent": return t("子代理");
    default: return t("技能");
  }
}

/** Known diagnostic event kinds → Chinese source text; unknown passes through. */
const DIAGNOSTIC_KIND_TEXT: Record<string, string> = {
  dispatch: "派发",
  dispatched: "派发",
  start: "启动",
  started: "启动",
  retry: "重试",
  retried: "重试",
  tool: "工具调用",
  error: "错误",
  failed: "失败",
  blocked: "阻塞",
  context: "上下文",
  integration: "集成",
  complete: "完成",
  completed: "完成",
  cancel: "中断",
  cancelled: "中断",
  approval: "审批",
};
export function diagnosticKindLabel(kind: string): string {
  const source = DIAGNOSTIC_KIND_TEXT[kind];
  return source ? t(source) : kind;
}

/**
 * MCP connection label per server, shared by the list dot and the detail view.
 * `childConnected` is host-computed from the broker: the main session never
 * loads MCP under Super Agent, so the CLI's `blocked` flag is a design
 * decision, not a broken server.
 */
export function mcpStatusLabel(
  view: McpServerStatusView & { contextTokens?: number; childConnected?: boolean } | undefined,
  discovering = false,
): string {
  if (!view) return t("状态未知");
  if (view.childConnected === true) return t("已在超流体连接");
  if (view.childConnected === false) return t("超流体连接失败");
  if (view.disabled) return t("已禁用");
  // A broker handshake / tool discovery still in flight is a blue "connecting"
  // state — never a red failure, and never the neutral "main session does not
  // load MCP" verdict (only applies once discovery is settled).
  if (view.status === "connecting" || (discovering && (view.tools?.length ?? 0) === 0 && !view.error)) return t("连接中…");
  if (view.blocked) return t("主会话未加载 MCP");
  switch (view.status) {
    case "connected": return t("已连接");
    default: return t("未连接");
  }
}

/** Super Agent session status — the text half of the icon+colour+label trio. */
export function superStatusLabel(session: SuperSessionUi): string {
  // A queued delegation waits for a free concurrency slot — say so instead of
  // pretending it started.
  if (session.queued && session.status === "preparing") return t("排队中");
  switch (session.status) {
    case "preparing": return t("准备中");
    case "running": return t("运行中");
    case "awaiting_input": return t("等你回答");
    case "completed": return t("已完成");
    case "failed": return t("失败");
    case "cancelled": return t("已中断");
  }
}

/** Failure classification → Chinese source text (enum stays in shared). */
export function failureKindLabel(kind: SuperBoardFailureKind): string {
  switch (kind) {
    case "retryable": return t("可重试的失败");
    case "terminal": return t("不可重试的失败");
    case "blocked": return t("阻塞");
    case "interrupted": return t("中断退出");
  }
}

/** Turn-change status label. */
export function turnStatusLabel(status: TurnChangeUi["status"]): string {
  return t(status === "completed" ? "已完成" : status === "failed" ? "失败" : status === "pending" ? "等待执行" : "执行中");
}
