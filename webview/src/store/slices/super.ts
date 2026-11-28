import type { Block, HostToWebview, SuperProfileModelsUi } from "../../../../shared/messages";
import { t } from "../../i18n";
import type { StateCreator } from "zustand";
import { rt } from "../runtime";
import type { ChatStore } from "../types";

export interface SuperSlice {
  /**
   * Live transcripts of the main session's child sessions, keyed by child id.
   * They ride their OWN `superTranscript` channel (never the main `blocks`),
   * so the detail pane renders the exact same block components as the main
   * transcript without breaking the blockPatch anchor.
   */
  superTranscripts: Record<string, Block[]>;
  superResidueConfirm: Extract<HostToWebview, { type: "superResidueConfirm" }> | null;
  respondSuperResidueConfirm: (confirmed: boolean) => void;
  superResidueList: Extract<HostToWebview, { type: "superResidueList" }> | null;
  superResidueRequestId: string | null;
  superResidueLoading: boolean;
  requestSuperResidueList: () => void;
  handleSuperResidueAction: (action: "merge" | "discard", sessionIds: string[]) => void;
  superProfileModelsView: SuperProfileModelsUi | null;
  superProfileModelsRequestId: number | null;
  requestSuperProfileModels: (profileName: string) => void;
}

export const createSuperSlice: StateCreator<ChatStore, [], [], SuperSlice> = (set, get) => ({
  superTranscripts: {},
  superResidueConfirm: null,
  superResidueList: null,
  superResidueRequestId: null,
  superResidueLoading: false,
  superProfileModelsView: null,
  superProfileModelsRequestId: null,
  respondSuperResidueConfirm: (confirmed) => {
    const request = get().superResidueConfirm;
    if (!request) return;
    // Clear synchronously BEFORE sending: a second click / Esc-on-backdrop
    // racing the re-render must not post a second answer.
    set({ superResidueConfirm: null });
    get().send({ type: "respondSuperResidueConfirm", requestId: request.requestId, confirmed });
    // 这条确认框也服务于「丢弃残留」：确认后宿主的清单已经变了，刷新一次
    // 让看板显示真实结果（清空并新建那条流程没有请求过清单，不会触发）。
    if (confirmed && get().superResidueRequestId !== null) get().requestSuperResidueList();
  },
  requestSuperResidueList: () => {
    const requestId = `webview-residue-${++rt.superResidueRequestSeq}`;
    set({ superResidueRequestId: requestId, superResidueLoading: true });
    get().send({ type: "requestSuperResidueList", requestId });
  },
  requestSuperProfileModels: (profileName) => {
    // 自增序号即「最近一次请求」的权威 id：宿主回包原样带回，只有配对的
    // 那一条能入库（see applyHostMessage 的 superProfileModels 分支）。
    const requestId = ++rt.superProfileModelsRequestSeq;
    set({ superProfileModelsRequestId: requestId });
    get().send({ type: "refreshSuperProfileModels", profileName, requestId });
  },
  handleSuperResidueAction: (action, sessionIds) => {
    const ids = sessionIds.filter((id) => typeof id === "string" && id.length > 0);
    if (ids.length === 0) return;
    const list = get().superResidueList;
    if (!list || !list.confirmToken) {
      // 没有令牌 = 用户还没拿到清单（或回包被丢弃）：如实提示并重新请求，
      // 绝不发一条注定被宿主拒绝的处置消息。
      get().notify(t("残留清单已过期，正在重新获取"), "warning");
      get().requestSuperResidueList();
      return;
    }
    get().send({
      type: "superResidueHandle",
      action,
      sessionIds: ids,
      confirmToken: list.confirmToken,
    });
    // 令牌是一次性的：宿主消费后旧令牌立即失效。先清掉本地令牌（保留清单
    // 行让视图不闪空），再立刻换发新清单 —— 刷新回包到达前的第二次点击会
    // 走「令牌缺失」分支重新请求，而不是拿死令牌再发一条被宿主拒绝的消息。
    set({ superResidueList: { ...list, confirmToken: "" } });
    get().requestSuperResidueList();
  },
});
