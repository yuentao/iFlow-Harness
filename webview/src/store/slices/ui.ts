import type { StateCreator } from "zustand";
import type { ChatStore } from "../types";

export interface UiSlice {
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
