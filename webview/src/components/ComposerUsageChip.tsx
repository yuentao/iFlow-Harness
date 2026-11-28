import type { ModelMetadataSource, UsageNumberSource } from "../../../shared/messages";
import { formatCost } from "../format";
import { t } from "../i18n";
import { useChat } from "../store";

/**
 * Session token usage, read as PRIMITIVE selectors — postMessage re-clones the
 * usage object on every patch, so an object selector would re-render on every
 * blockPatch (up to 12.5/s while streaming); primitives only move when the
 * host's throttled real-time refresh actually changes a number. Both consumers
 * below are tiny leaf components, so the live refresh never re-renders the
 * whole Composer.
 *
 * The host zeroes usage at session start, so the readout shows real numbers
 * from the first paint; it hides only when the field is absent entirely (older
 * hosts).
 *
 * M1 P0-6: when the host resolves a context window for the active model, the
 * chip grows a mini occupancy bar (post-compression context / window, hover
 * shows the per-kind breakdown; a fallback window is labeled 估算).
 * M1 P1-6: an estimated cost (unit price × cached token sums) rides along
 * when a price is known for the model.
 */
function useUsage() {
  const hasUsage = useChat((s) => s.state?.usage != null);
  const inputTokens = useChat((s) => s.state?.usage?.inputTokens ?? 0);
  const outputTokens = useChat((s) => s.state?.usage?.outputTokens ?? 0);
  const contextWindow = useChat((s) => s.state?.usage?.contextWindow ?? null);
  const contextUsed = useChat((s) => s.state?.usage?.contextUsed ?? 0);
  const estimated = useChat((s) => s.state?.usage?.estimated ?? false);
  const usageAuthoritative = useChat((s) => s.state?.usage?.usageAuthoritative ?? false);
  const estimatedCost = useChat((s) => s.state?.usage?.estimatedCost ?? null);
  const cacheReadTokens = useChat((s) => s.state?.usage?.cacheReadTokens ?? 0);
  // T-2/3/4 provenance: read as PRIMITIVES so the clone-on-patch behavior of
  // postMessage cannot re-render this leaf on every streamed block. A missing
  // field is null — the UI must then say 来源未知, never assume authoritative.
  const sourceContextUsed = useChat((s) => s.state?.usage?.sources?.contextUsed ?? null);
  const sourceSplit = useChat((s) => s.state?.usage?.sources?.split ?? null);
  const sourceWindow = useChat((s) => s.state?.usage?.sources?.window ?? null);
  const sourceCost = useChat((s) => s.state?.usage?.sources?.cost ?? null);
  const capturedAt = useChat((s) => s.state?.usage?.capturedAt ?? null);
  const sourceUrl = useChat((s) => s.state?.usage?.sourceUrl ?? null);
  const bdUser = useChat((s) => s.state?.usage?.breakdown?.user ?? 0);
  const bdAssistant = useChat((s) => s.state?.usage?.breakdown?.assistant ?? 0);
  const bdTool = useChat((s) => s.state?.usage?.breakdown?.tool ?? 0);
  const bdThought = useChat((s) => s.state?.usage?.breakdown?.thought ?? 0);
  const bdPrefill = useChat((s) => s.state?.usage?.breakdown?.prefill ?? 0);
  const pct =
    contextWindow && contextWindow > 0
      ? Math.min(100, Math.round((contextUsed / contextWindow) * 100))
      : null;
  return {
    hasUsage,
    inputTokens,
    outputTokens,
    contextWindow,
    contextUsed,
    pct,
    estimated,
    usageAuthoritative,
    estimatedCost,
    cacheReadTokens,
    sourceContextUsed,
    sourceSplit,
    sourceWindow,
    sourceCost,
    capturedAt,
    sourceUrl,
    bdUser,
    bdAssistant,
    bdTool,
    bdThought,
    bdPrefill,
  };
}

type Usage = ReturnType<typeof useUsage>;

function usageBarTone(pct: number): string {
  return pct >= 90 ? "bg-destructive" : pct >= 70 ? "bg-warning" : "bg-primary/70";
}

/**
 * T-2/3/4 — 用量来源「一眼可读」标签。所有标签只是把宿主 U1 `sources`
 * 描述的既有计算路径翻译成中文，不重新推算、不打分。来源缺失一律返回
 * 「来源未知」，绝不能回退成「内核上报 / 权威」——把估算冒充实测正是本
 * 单元要消灭的问题。
 */
function usageNumberLabel(src: UsageNumberSource | null): string {
  switch (src) {
    case "kernel-report":
      return t("内核上报");
    case "transcript-estimate":
      return t("转录估算");
    case "lower-bound":
      return t("最低估算");
    default:
      return t("来源未知");
  }
}

function modelMetadataLabel(src: ModelMetadataSource | null): string {
  switch (src) {
    case "user":
      return t("用户配置");
    case "builtin-table":
      return t("内置表");
    case "ai-supplement":
      return t("AI 补充");
    // 五档权威链的第 2/3 档（占用条与 CLI 共用同一 resolver）：数值来自活动
    // API 配置档 / 内核 settings.json 顶层，不是猜测出来的估算值。
    case "profile":
      return t("API 配置");
    case "settings":
      return t("内核配置");
    case "fallback-estimate":
      return t("回退估算");
    default:
      return t("来源未知");
  }
}

/** 占用条 / 拆分数字前缀：权威无前缀、转录估算 ≈、下界 ≥、未知 ?（不裸奔成权威）。 */
function usageNumberPrefix(src: UsageNumberSource | null): string {
  switch (src) {
    case "kernel-report":
      return "";
    case "transcript-estimate":
      return "≈";
    case "lower-bound":
      return "≥";
    default:
      return "?";
  }
}

/** 成本前缀：用户配置 / 内置表 / AI 补充单价视为已知值（无前缀），回退估算加 ≈，未知 ?。 */
function costPrefix(src: ModelMetadataSource | null): string {
  switch (src) {
    case "user":
    case "builtin-table":
    case "ai-supplement":
      return "";
    case "fallback-estimate":
      return "≈";
    default:
      return "?";
  }
}

/** 采集时间的诚实文案：缺失就说来源未知，不伪造时间戳。 */
function capturedAtLabel(at: number | null): string {
  return at != null && Number.isFinite(at) ? new Date(at).toLocaleString() : t("来源未知");
}

/** Full breakdown, shared by the chip's tooltip and the menu summary.
 * The breakdown carries the PREFILL bucket — the fixed per-request overhead
 * the model reads on every request (system prompt / memory / tool
 * declarations). Without it the occupancy looked like "the conversation so
 * far" while the model actually reads tens of thousands of tokens of
 * instructions. In the estimate path a caveat line marks the number as a
 * lower bound: the CLI's built-in tool declarations and its directory
 * listing never reach the ACP wire, so only the kernel-reported number
 * covers them. */
function usageTooltip(u: Usage): string {
  const breakdownLine =
    u.bdPrefill > 0
      ? t(
          "用户 {0} tokens，助手 {1} tokens，工具 {2} tokens，思考 {3} tokens，固定开销 {4} tokens",
          u.bdUser.toLocaleString(),
          u.bdAssistant.toLocaleString(),
          u.bdTool.toLocaleString(),
          u.bdThought.toLocaleString(),
          u.bdPrefill.toLocaleString(),
        )
      : t(
          "用户 {0} tokens，助手 {1} tokens，工具 {2} tokens，思考 {3} tokens",
          u.bdUser.toLocaleString(),
          u.bdAssistant.toLocaleString(),
          u.bdTool.toLocaleString(),
          u.bdThought.toLocaleString(),
        );
  const prefillNote = u.bdPrefill > 0 ? t("固定开销 = 系统提示词、记忆和工具说明，每次请求都要带上") : "";
  const caveatLine = !u.usageAuthoritative && u.bdPrefill > 0 ? t("估算没有算上内核内置的工具说明和目录清单") : "";
  // T-4：ACP wire 不带输入/输出拆分，拆分永远是转录估算；按 sources.split
  // 如实标注，缺失就标「来源未知」而不是冒称权威。
  const splitLine = t(
    "输入 {0}{1} tokens，输出 {2}{3} tokens（拆分来源：{4}）",
    usageNumberPrefix(u.sourceSplit),
    u.inputTokens.toLocaleString(),
    usageNumberPrefix(u.sourceSplit),
    u.outputTokens.toLocaleString(),
    usageNumberLabel(u.sourceSplit),
  );
  // T-2：一行说清 token 从哪来、单价从哪来、什么时候采集、引用了哪个链接。
  // 每个分量独立处理缺失，绝不拼出一个「看起来很准」的假来源。
  const provenanceLine = t(
    "数据出处：token 来自{0}，单价来自{1}，采集时间 {2}，{3}",
    usageNumberLabel(u.sourceContextUsed),
    modelMetadataLabel(u.sourceCost),
    capturedAtLabel(u.capturedAt),
    u.sourceUrl ? t("来源链接：{0}", u.sourceUrl) : t("无来源链接"),
  );
  const windowLine = t("窗口来源：{0}", modelMetadataLabel(u.sourceWindow));
  const costLine =
    u.estimatedCost !== null
      ? t("预估成本 {0}（按公开单价估算）", costPrefix(u.sourceCost) + formatCost(u.estimatedCost))
      : t("该模型无单价记录，不显示成本");
  return u.pct === null
    ? [
        t(
          u.usageAuthoritative
            ? "当前上下文 {0} tokens（内核上报）"
            : "当前上下文约 {0} tokens（本地估算；压缩后按压缩结果重算）",
          (u.usageAuthoritative ? u.contextUsed : u.inputTokens).toLocaleString(),
        ),
        splitLine,
        breakdownLine,
        prefillNote,
        caveatLine,
        windowLine,
        provenanceLine,
      ]
        .filter(Boolean)
        .join("\n")
    : [
        t(
          "上下文占用 {0} / {1}（{2}%{3}{4}）",
          u.contextUsed.toLocaleString(),
          (u.contextWindow as number).toLocaleString(),
          u.pct,
          u.estimated ? t("，上限为估算值") : "",
          u.usageAuthoritative ? t("，占用为内核上报值") : "",
        ),
        splitLine,
        breakdownLine,
        prefillNote,
        caveatLine,
        u.cacheReadTokens > 0 ? t("缓存读取 {0} tokens", u.cacheReadTokens.toLocaleString()) : "",
        costLine,
        windowLine,
        provenanceLine,
      ]
        .filter(Boolean)
        .join("\n");
}

/**
 * Compact occupancy readout embedded in the model trigger (UI-audit 4.6:
 * model + usage are ONE chip — the row used to carry both separately). Hover
 * carries the full breakdown; the always-available session detail lives in the
 * status-bar tooltip (a menu section was tried here first and was unreachable
 * behind a gateway's long model list).
 */
export function SessionUsageChip() {
  const u = useUsage();
  if (!u.hasUsage) return null;
  const hoverTitle = usageTooltip(u);
  return (
    <span
      title={hoverTitle}
      className="flex shrink-0 items-center gap-1 font-mono text-ui-caption tabular-nums text-muted-foreground/80 @max-[620px]:hidden"
    >
      {u.pct !== null && (
        <span className="ml-0.5 flex items-center gap-1">
          <span className="h-1 w-12 overflow-hidden rounded-full bg-border/70">
            <span
              className={`block h-full rounded-full transition-all duration-300 ${usageBarTone(u.pct)}`}
              style={{ width: `${u.pct}%` }}
            />
          </span>
          <span className={u.pct >= 90 ? "text-destructive" : u.pct >= 70 ? "text-warning" : ""}>
            {usageNumberPrefix(u.sourceContextUsed)}
            {u.pct}%
          </span>
        </span>
      )}
      {u.estimatedCost !== null && (
        <span className="ml-0.5 opacity-80" title={hoverTitle}>
          {costPrefix(u.sourceCost)}
          {formatCost(u.estimatedCost)}
        </span>
      )}
    </span>
  );
}
