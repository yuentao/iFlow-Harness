import { useState } from "react";
import type { HostToWebview } from "../../../shared/messages";
import { t } from "../i18n";
import { useChat } from "../store";
import { useHostMessage } from "../use-host-message";
import { Button } from "./ui";

type InitIndexProgress = Extract<HostToWebview, { type: "initIndexProgress" }>;

/**
 * `/init` 索引进度条（含「暂时跳过」按钮）。
 *
 * 单个进度条取代逐批文本状态行：宿主用单调递增的 `completed` 与固定的 `total`
 * 驱动百分比，批次并发完成也不会倒退。`status=success` 收起整条，`failed`
 * 显示失败态。30s 阈值仍由宿主判定（canSkip），webview 不自行计时；点击只发
 * `initIndexSkip`，索引 promise 不取消、继续后台跑完并走既有幂等补注入路径。
 *
 * `clicked` 是本地一次性门：点击后立即收起按钮，不必等宿主回包，也防止往返
 * 窗口内重复点击发出第二条消息。
 */
export function InitIndexSkipBar() {
  const [progress, setProgress] = useState<InitIndexProgress | null>(null);
  const [clicked, setClicked] = useState(false);
  const send = useChat((s) => s.send);

  useHostMessage("initIndexProgress", (msg) => {
    setProgress(msg);
    // 新一轮索引 / 索引结束 / 已跳过都重置本地一次性门。
    if (!msg.active || msg.skipped || msg.status !== "running") setClicked(false);
  });

  if (!progress) return null;
  // 成功结束：整条收起（完成信息由常规 muted 完成行承载）。
  if (progress.status === "success") return null;
  const failed = progress.status === "failed";
  // 未开始 / 已跳过 / 本地已点跳过：收起；失败态例外，必须让用户看见。
  if (!failed && (!progress.active || progress.skipped || clicked)) return null;

  const total = progress.total;
  const completed = total > 0 ? Math.min(progress.completed, total) : progress.completed;
  const percent = total > 0 ? Math.min(100, Math.round((completed / total) * 100)) : 0;

  if (failed) {
    return (
      <div className="system-note stream-in mx-3 mb-1 flex shrink-0 flex-wrap items-center gap-2 rounded-lg border border-destructive/40 bg-destructive/10 px-2.5 py-1.5 text-ui-caption leading-relaxed text-destructive">
        <span className="min-w-0 flex-1">{t("项目索引生成失败（不影响 /init）")}</span>
        {total > 0 && (
          <span className="shrink-0 font-mono tabular-nums">{completed}/{total}</span>
        )}
      </div>
    );
  }

  return (
    <div className="system-note stream-in mx-3 mb-1 flex shrink-0 flex-wrap items-center gap-2 rounded-lg border border-border bg-surface/60 px-2.5 py-1.5 text-ui-caption leading-relaxed text-muted-foreground">
      <span className="shrink-0">{t("项目索引进度")}</span>
      <div
        className="h-1 min-w-0 flex-1 overflow-hidden rounded-full bg-border/40"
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
      <span className="shrink-0 font-mono tabular-nums">
        {total > 0 ? `${percent}% ${completed}/${total}` : t("生成中")}
      </span>
      {progress.canSkip && (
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
  );
}