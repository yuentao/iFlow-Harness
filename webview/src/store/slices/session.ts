import type { SessionState } from "../../../../shared/messages";
import type { StateCreator } from "zustand";
import { PENDING_TIMEOUT_MS, rt } from "../runtime";
import type { ChatStore, PendingOp, PendingOpKind } from "../types";

export interface SessionSlice {
  state: SessionState | null;
  /**
   * Bumped on every outgoing sendPrompt. MessageList subscribes to force
   * scroll-to-bottom on send; the RO follow intentionally stays off while the
   * user is scrolled up, but sending is an explicit "take me to the live turn"
   * intent.
   */
  promptSeq: number;
  /** Optimistic switch lock, null when idle (see PendingOp). */
  pending: PendingOp | null;
  beginPending: (kind: PendingOpKind, target: string) => void;
  /** Drop the optimistic switch lock (cancelled switch, aborted dialog). */
  clearPending: () => void;
}

export const createSessionSlice: StateCreator<ChatStore, [], [], SessionSlice> = (set) => ({
  state: null,
  promptSeq: 0,
  pending: null,
  beginPending: (kind, target) => {
    if (rt.pendingTimer) clearTimeout(rt.pendingTimer);
    set({ pending: { kind, target } });
    rt.pendingTimer = setTimeout(() => {
      rt.pendingTimer = null;
      set({ pending: null });
    }, PENDING_TIMEOUT_MS);
  },
  clearPending: () => {
    if (rt.pendingTimer) {
      clearTimeout(rt.pendingTimer);
      rt.pendingTimer = null;
    }
    set({ pending: null });
  },
});
