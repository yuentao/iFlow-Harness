import { useState } from "react";
import type { HostToWebview } from "../../../shared/messages";
import { t } from "../i18n";
import { useChat } from "../store";
import { useHostMessage } from "../use-host-message";
import { Button } from "./ui";

type InitIndexProgress = Extract<HostToWebview, { type: "initIndexProgress" }>;

/**
 * `/init` 索引进度条上的「暂时跳过」按钮。
 *
 * 30s 阈值由宿主判定，webview 不自行计时 —— 只按 `initIndexProgress` 的
 * 显隐状态渲染；点击只发 `initIndexSkip`，宿主立刻放行主会话回合，索引
 * promise 不取消、继续在后台跑完并走既有幂等补注入路径。
 *
 * `clicked` 是本地一次性门：点击后立即收起按钮，不必等宿主回包，也防止
 * 往返窗口内重复点击发出第二条消息。
 */
export function InitIndexSkipBar() {
  const [progress, setProgress] = useState<InitIndexProgress | null>(null);
  const [clicked, setClicked] = useState(false);
  const send = useChat((s) => s.send);

  useHostMessage("initIndexProgress", (msg) => {
    setProgress(msg);
    // 新一轮索引 / 索引结束 / 已跳过都重置本地一次性门。
    if (!msg.active || msg.skipped) setClicked(false);
  });

  // 索引未开始、已结束或用户已跳过：整条收起（跳过后的完成状态行走常规
  // muted 状态行，不在这里重复展示）。
  if (!progress?.active || progress.skipped || clicked) return null;
  // 未满 30s 阈值：只有进度状态行，没有按钮。
  if (!progress.canSkip) return null;

  return (
    <div className="system-note stream-in mx-3 mb-1 flex shrink-0 flex-wrap items-center gap-2 rounded-lg border border-border bg-surface/60 px-2.5 py-1.5 text-ui-caption leading-relaxed text-muted-foreground">
      <span className="min-w-0 flex-1">
        {t("索引耗时较长，可先跳过等待（索引将在后台继续完成）")}
      </span>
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
    </div>
  );
}
