import type {
  ContextWindowOverridesUi,
  HostSettingsUi,
  ModelMetadataStateUi,
} from "../../../../shared/messages";
import type { StateCreator } from "zustand";
import {
  applyUiScale,
  DEFAULT_HOST_SETTINGS,
  superProfilePointerCleared,
} from "../runtime";
import type { ChatStore } from "../types";

export interface SettingsSlice {
  /**
   * Host-owned extension settings mirrored for the settings panel. VSCode
   * configuration is the source of truth; the host pushes the effective
   * values on ready and after every change.
   */
  hostSettings: HostSettingsUi;
  updateHostSetting: (patch: Partial<HostSettingsUi>) => void;
  /** 「上下文窗口覆写」编辑器的数据源；null = 还没收到首次推送。 */
  contextWindowOverridesView: ContextWindowOverridesUi | null;
  /** WebView-local mirror of the host's 「联网补充模型数据」 fetch lifecycle. */
  modelMetadata: ModelMetadataStateUi;
}

export const createSettingsSlice: StateCreator<ChatStore, [], [], SettingsSlice> = (set, get) => ({
  hostSettings: { ...DEFAULT_HOST_SETTINGS },
  contextWindowOverridesView: null,
  modelMetadata: { state: "idle" },
  updateHostSetting: (patch) => {
    set((s) => ({
      hostSettings: { ...s.hostSettings, ...patch },
      // 乐观更新也要让模型列表随选择作废：宿主回声要晚一个往返，期间不能让
      // 上一个端点的候选列表冒充新选择的结果。
      ...(superProfilePointerCleared(s.hostSettings, patch) ? { superProfileModelsView: null } : {}),
    }));
    const next = get().hostSettings;
    applyUiScale(next.uiFontSize, next.uiDensity);
    get().send({ type: "setHostSettings", ...patch });
  },
});
