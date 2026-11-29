import { playCue } from "../runtime";
import type { HostMessageHandler } from "./context";

/** Pure UI effects: editor theme (with aurora intensity) and sound cues. */
export const handleUiMessage: HostMessageHandler = (ctx, msg) => {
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
