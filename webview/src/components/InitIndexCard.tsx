import { useEffect, useState } from "react";
import { AlertTriangle, Check, Loader2, SkipForward } from "lucide-react";
import type { Block, HostToWebview } from "../../../shared/messages";
import { t } from "../i18n";
import { useChat } from "../store";
import { useHostMessage } from "../use-host-message";
import { Button, Chip } from "./ui";

type InitIndexProgress = Extract<HostToWebview, { type: "initIndexProgress" }>;

const EMPTY_BLOCKS: readonly Block[] = [];
/** 完成态短暂停留后收起：给足阅读时间，又不让它退化成页面底部常驻条。 */
const DONE_LINGER_MS = 4_000;

/** 完成行末尾的计数短语交给 chip 呈现，正文不再重复同一个数字。 */
function withoutCountPhrase(text: string, phrase: string): string {
  const idx = text.lastIndexOf(phrase);
  if (idx < 0) return text;
  let cut = idx;
  while (cut > 0 && /[，,：:\s]/.test(text[cut - 1] ?? "")) cut--;
  return text.slice(0, cut).trim();
}

/**
 * `/init` 的统一视觉卡片，由 MessageList 渲染在 init 那一轮的消息流里
 * （不再贴在面板底部）。宿主把索引进度（`initIndexProgress`）与各阶段说明行
 * （`systemKind: "init-index"` 的 muted 文本块，含 CLI 发出的
 * 「AGENTS.md 已存在…」）投递过来，这里把进行中 / 跳过 / 完成 / 失败收进
 * 同一张卡，按到达顺序排成「索引生成 → 完成 → 开始分析写入」一条流。
 *
 * 完成态短暂停留后自动隐藏，新一轮初始化或新会话才重新出现；失败态保留，
 * 因为失败需要用户看见并处理（宿主另有 toast，但转录里的记录不应消失）。
 * token 自动注入 chip 属于 InjectedContextCard，语义不变。
 */
export function InitIndexCard() {
  const [progress, setProgress] = useState<InitIndexProgress | null>(null);
  const [clicked, setClicked] = useState(false);
  const [dismissed, setDismissed] = useState(false);
  const send = useChat((s) => s.send);
  // 选稳定的 blocks 引用，过滤放在组件体里做：zustand selector 返回新数组会
  // 破坏 getSnapshot 缓存并触发重渲染循环。
  const blocks = useChat((s) => s.state?.blocks ?? EMPTY_BLOCKS);
  const sessionId = useChat((s) => s.state?.sessionId ?? null);
  const promptSeq = useChat((s) => s.promptSeq);

  // 新会话不得继承上一轮留下的完成态卡片与本地跳过门。
  useEffect(() => {
    setProgress(null);
    setClicked(false);
    setDismissed(false);
  }, [sessionId]);

  useHostMessage("initIndexProgress", (msg) => {
    setProgress(msg);
    // 新一轮索引（active/running/未跳过）撤销自动隐藏，让卡片重新出现；
    // 索引结束 / 已跳过都重置本地一次性门。
    if (msg.active && msg.status === "running" && !msg.skipped) setDismissed(false);
    if (!msg.active || msg.skipped || msg.status !== "running") setClicked(false);
  });

  const statusLines = blocks.filter(
    (b): b is Extract<Block, { kind: "text" }> =>
      b.kind === "text" && b.system === true && b.systemKind === "init-index",
  );
  const latest = statusLines.at(-1)?.text?.trim() ?? "";
  const failed = progress?.status === "failed";
  const success = progress?.status === "success";
  const skipped = progress?.skipped === true;
  // 没有进度消息但仍有状态行（恢复的旧会话）：以最后一条状态行推断完成态。
  const restoredDone = !progress && /(完成|complete)/i.test(latest);
  const done = success || restoredDone;

  // 完成态短暂停留后自动隐藏。doneKey 把「完成」与「最后一条说明行」绑定：
  // 完成行之后又到达的 AGENTS.md 说明行会重启计时，让用户看完这一整条流。
  // 失败态不计时——失败要留在转录里供回溯/处理。
  const doneKey = done && !failed ? `${progress?.status ?? "restored"}:${latest}` : "";
  useEffect(() => {
    if (!doneKey) return;
    const id = window.setTimeout(() => setDismissed(true), DONE_LINGER_MS);
    return () => window.clearTimeout(id);
  }, [doneKey]);

  // 完成态下用户下一次输入立即收起：不让已经结束的 init 卡片压新一轮对话。
  useEffect(() => {
    if (promptSeq > 0 && done && !failed) setDismissed(true);
    // done/failed 的变化由上面的计时器负责；这里只响应 promptSeq 的跃迁。
  }, [promptSeq]);

  if (dismissed) return null;
  if (!progress && statusLines.length === 0) return null;

  const total = progress?.total ?? 0;
  const rawCompleted = progress?.completed ?? 0;
  const completed = total > 0 ? Math.min(rawCompleted, total) : rawCompleted;
  const percent = total > 0 ? Math.min(100, Math.round((completed / total) * 100)) : 0;
  const showProgress = !done && !failed && !skipped && !clicked && progress?.active === true;

  // 完成文案里恰好一个数字（zh「共 562 个模块」/ en「562 modules」），用作
  // 计数摘要；没有可解析数字时不显示 chip，绝不编造。
  const moduleCount = done ? Number(latest.match(/(\d+)/)?.[1] ?? NaN) : NaN;
  const hasModuleCount = Number.isFinite(moduleCount);

  const fallbackText =
    failed
      ? t("项目索引生成失败（不影响 /init）")
      : done
        ? t("项目索引完成")
        : skipped
          ? t("已跳过等待，索引将在后台继续完成")
          : t("正在生成项目索引…");
  // 状态说明按到达顺序排成一条流；进度消息先到、状态行后到时也有兜底行。
  const rows = (statusLines.length > 0 ? statusLines.map((b) => b.text.trim()).filter(Boolean) : [latest || fallbackText]).map(
    (row) => (done && hasModuleCount ? withoutCountPhrase(row, t("共 {0} 个模块", moduleCount)) : row),
  );

  const Icon = failed ? AlertTriangle : done ? Check : skipped ? SkipForward : Loader2;

  return (
    <div
      data-testid="init-index-card"
      role="status"
      aria-label={t("项目初始化")}
      className={`system-note stream-in card-lift mx-3 mb-1 shrink-0 overflow-hidden rounded-lg border bg-card shadow-card ${
        failed ? "border-destructive/40" : "border-border/60"
      }`}
    >
      <div className="flex flex-wrap items-center gap-x-2 gap-y-1 px-2.5 py-1.5 text-ui-caption leading-relaxed">
        <Icon
          className={`size-3.5 shrink-0 ${failed ? "text-destructive" : done ? "text-primary" : "text-muted-foreground"} ${
            showProgress ? "animate-spin" : ""
          }`}
          aria-hidden="true"
        />
        <span className={`shrink-0 font-semibold ${failed ? "text-destructive" : "text-foreground"}`}>
          {t("项目初始化")}
        </span>
        {hasModuleCount && <Chip tone="muted">{t("共 {0} 个模块", moduleCount)}</Chip>}
        {!done && (
          <span className="shrink-0 font-mono tabular-nums text-muted-foreground">
            {total > 0 ? `${percent}% ${completed}/${total}` : t("生成中")}
          </span>
        )}
        {showProgress && progress.canSkip && (
          <Button
            variant="secondary"
            size="sm"
            className="shrink-0"
            onClick={() => {
              setClicked(true);
              send({ type: "initIndexSkip" });
            }}
          >
            {t("暂时跳过")}
          </Button>
        )}
      </div>
      <div className="flex flex-col gap-0.5 border-t border-border/50 px-2.5 py-1.5 text-ui-caption leading-relaxed">
        {rows.map((row, i) => {
          const isCurrent = i === rows.length - 1 && !done && !failed && !skipped;
          const RowIcon = isCurrent ? Loader2 : Check;
          return (
            <div key={`${i}-${row}`} className="flex min-w-0 items-start gap-1.5">
              <RowIcon
                className={`mt-0.5 size-3 shrink-0 ${failed ? "text-destructive" : isCurrent ? "text-muted-foreground animate-spin" : "text-primary"}`}
                aria-hidden="true"
              />
              <span
                className={`min-w-0 flex-1 truncate ${isCurrent ? "text-foreground/80" : "text-muted-foreground"}`}
                title={row}
              >
                {row}
              </span>
            </div>
          );
        })}
      </div>
      {showProgress && (
        <div
          className="h-1 w-full bg-border/40"
          role="progressbar"
          aria-label={t("项目索引进度")}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={percent}
        >
          <div
            className="h-full rounded-full bg-primary transition-[width] duration-300 ease-linear"
            style={{ width: `${percent}%` }}
          />
        </div>
      )}
    </div>
  );
}