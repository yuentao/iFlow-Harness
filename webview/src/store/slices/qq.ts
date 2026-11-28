import {
  pickQqSettingsUi,
  type HostToWebview,
  type QqSettingsUi,
} from "../../../../shared/messages";
import type { StateCreator } from "zustand";
import type { ChatStore } from "../types";

export interface QqSlice {
  /**
   * QQ 远程任务设置快照。独立于 `state`：`snapshot` / `blockPatch` 只换转录与
   * 会话元数据，绝不覆盖它。默认值由 `pickQqSettingsUi` 归一。
   */
  qqSettings: QqSettingsUi;
  /** 最近一次连接检查 / 适配器状态回执；null = 尚未收到。 */
  qqStatus: { connected: boolean; detail?: string } | null;
  /** 远程接续开关的 webview 内存态（host 经 `qqTakeoverState` 回推）。 */
  remoteTakeover: boolean;
  /** QQ 授权模型：白名单外的人发来消息时留下的待审核记录。 */
  qqPendingUsers: Extract<HostToWebview, { type: "qqPendingUsers" }>["users"];
  /** 一键接入：QQ 官方机器人扫码授权二维码回执。 */
  qqLoginQr: Extract<HostToWebview, { type: "qqLoginQr" }> | null;
  /** 一键接入：QQ 官方机器人准备/配置/启动/授权各阶段的进度回执。 */
  qqManagedStatus: Extract<HostToWebview, { type: "qqManagedStatus" }> | null;
}

export const createQqSlice: StateCreator<ChatStore, [], [], QqSlice> = () => ({
  qqSettings: pickQqSettingsUi({}, { hasAppSecret: false }),
  qqStatus: null,
  remoteTakeover: false,
  qqPendingUsers: [],
  qqLoginQr: null,
  qqManagedStatus: null,
});
