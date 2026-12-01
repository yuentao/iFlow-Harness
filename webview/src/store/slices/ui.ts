import type { StateCreator } from "zustand";
import type { ChatStore } from "../types";

export interface UiSlice {
  /** 宿主 `/init` 索引是否正在进行（running 且未跳过）。由 initIndexProgress
   * 消息投影，是新建/切换会话与发送按钮的防呆门控源；宿主未推过消息时为
   * false（旧宿主 / 未跑 init 的新会话），保持向后兼容。 */
  initIndexRunning: boolean;
  /** Latest editor theme from the host; null until the first `theme` message. */
  editorTheme: "light" | "dark" | null;
  /** True once the transcript is scrolled under the header (shadow at 0-crossing). */
  headerScrolled: boolean;
  setHeaderScrolled: (scrolled: boolean) => void;
  /** Focus view: collapse tool / thought / system blocks, text only. */
  focusMode: boolean;
  toggleFocusMode: () => void;
  /** One-shot "fill the composer" request (empty-state example chips). */
  composerDraftRequest: { text: string; seq: number } | null;
  requestDraft: (text: string) => void;
  clearDraftRequest: (seq: number) => void;
  /** Message action "记住这条" opens the quick-add dialog with this text. */
  memoryDraftRequest: { text: string; seq: number } | null;
  requestMemoryDraft: (text: string) => void;
  clearMemoryDraft: (seq: number) => void;
}

export const createUiSlice: StateCreator<ChatStore, [], [], UiSlice> = (set) => ({
  initIndexRunning: false,
  editorTheme: null,
  headerScrolled: false,
  setHeaderScrolled: (scrolled) => set({ headerScrolled: scrolled }),
  focusMode: false,
  toggleFocusMode: () => set((s) => ({ focusMode: !s.focusMode })),
  composerDraftRequest: null,
  requestDraft: (text) =>
    set((s) => ({
      composerDraftRequest: { text, seq: (s.composerDraftRequest?.seq ?? 0) + 1 },
    })),
  clearDraftRequest: (seq) =>
    set((s) => (s.composerDraftRequest?.seq === seq ? { composerDraftRequest: null } : s)),
  memoryDraftRequest: null,
  requestMemoryDraft: (text) =>
    set((s) => ({
      memoryDraftRequest: { text, seq: (s.memoryDraftRequest?.seq ?? 0) + 1 },
    })),
  clearMemoryDraft: (seq) =>
    set((s) => (s.memoryDraftRequest?.seq === seq ? { memoryDraftRequest: null } : s)),
});
