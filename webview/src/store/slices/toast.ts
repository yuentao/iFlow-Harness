import type { StateCreator } from "zustand";
import { LOCAL_TOAST_MS, rt } from "../runtime";
import type { ChatStore, ToastItem } from "../types";

export interface ToastSlice {
  toasts: ToastItem[];
  dismissToast: (id: number) => void;
  /** WebView-local notice; shares the host toast stack (one surface). */
  notify: (message: string, level?: ToastItem["level"]) => void;
}

export const createToastSlice: StateCreator<ChatStore, [], [], ToastSlice> = (set, get) => ({
  toasts: [],
  dismissToast: (id) => set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })),
  notify: (message, level = "info") => {
    // Local notices share the host toast stack (one notification surface) and
    // the same id sequence, so dismissToast works for both.
    const id = ++rt.toastSeq;
    set((s) => ({ toasts: [...s.toasts, { id, level, message }] }));
    setTimeout(() => get().dismissToast(id), LOCAL_TOAST_MS);
  },
});
