import { applyUiScale, superProfilePointerCleared } from "../runtime";
import type { HostMessageHandler } from "./context";

/**
 * Settings/model-metadata domain: host settings mirror, context-window
 * overrides and the web-search metadata lifecycle. The one-shot theme
 * migration (localStorage → synced setting) is kept verbatim.
 */
export const handleSettingsMessage: HostMessageHandler = (ctx, msg) => {
  if (msg.type === "defaultWorkspacePicked") {
    ctx.set((s) => ({
      hostSettings: { ...s.hostSettings, superAgentDefaultWorkspace: msg.path },
    }));
    return true;
  }
  if (msg.type === "hostSettings") {
    const { type, ...settings } = msg;
    void type;
    const uiFontSize = settings.uiFontSize ?? "standard";
    const uiDensity = settings.uiDensity ?? "standard";
    applyUiScale(uiFontSize, uiDensity);
    ctx.set((s) => ({
      hostSettings: { ...s.hostSettings, ...settings, uiFontSize, uiDensity },
      ...(superProfilePointerCleared(s.hostSettings, settings) ? { superProfileModelsView: null } : {}),
    }));
    // One-shot migration: the old theme toggle stored the choice in
    // localStorage. Now it is a synced setting; hand the legacy value to
    // the host once and clear the key so it never overrides a config edit.
    try {
      const legacy = window.localStorage.getItem("iflow-theme");
      if (legacy) {
        window.localStorage.removeItem("iflow-theme");
        if (settings.theme === "auto" && (legacy === "light" || legacy === "dark")) {
          ctx.get().updateHostSetting({ theme: legacy });
        }
      }
    } catch {
      // localStorage can be unavailable in hardened webviews.
    }
    return true;
  }
  if (msg.type === "contextWindowOverrides") {
    // The structured 「上下文窗口覆写」 editor's data source: the current
    // rows plus the current model's built-in window (for its one-click
    // suggestion). Full replacement — the host always sends the whole table.
    ctx.set({
      contextWindowOverridesView: {
        overrides: [...msg.overrides],
        ...(msg.currentModelId ? { currentModelId: msg.currentModelId } : {}),
        ...(msg.builtinWindow !== undefined ? { builtinWindow: msg.builtinWindow } : {}),
      },
    });
    return true;
  }
  if (msg.type === "modelMetadataState") {
    ctx.set({ modelMetadata: { state: msg.state, added: msg.added, error: msg.error } });
    return true;
  }
  return false;
};
