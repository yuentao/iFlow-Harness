import { playCue } from "../runtime";
import type { HostMessageHandler } from "./context";

/** Pure UI effects: editor theme (with aurora intensity), sound cues, and the
 * host-owned `/init` running flag (feeds the new-session / switch / send 防呆 gates). */
export const handleUiMessage: HostMessageHandler = (ctx, msg) => {
  if (msg.type === "initIndexProgress") {
    // 宿主权威：只有 active && running && 未跳过才算「索引进行中」。失败态
    // （status=failed）与跳过态都立即解锁，避免用户被永久挡在门外。
    const running = msg.active && msg.status === "running" && !msg.skipped;
    if (ctx.get().initIndexRunning !== running) ctx.set({ initIndexRunning: running });
    return true;
  }
  if (msg.type === "theme") {
    ctx.set({ editorTheme: msg.kind });
    if (msg.auroraIntensity !== undefined) {
      const pct = Math.min(100, Math.max(0, msg.auroraIntensity));
      document.documentElement.style.setProperty("--aurora-opacity", String(pct / 100));
    }
    return true;
  }
  if (msg.type === "playSound") {
    playCue(msg.kind);
    return true;
  }
  return false;
};
