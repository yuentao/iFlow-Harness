import type { ToastAction } from "../../../shared/messages";
import type { StoreApi } from "zustand";
import type { HostSlice } from "./slices/host";
import type { QqSlice } from "./slices/qq";
import type { SessionSlice } from "./slices/session";
import type { SettingsSlice } from "./slices/settings";
import type { SuperSlice } from "./slices/super";
import type { ToastSlice } from "./slices/toast";
import type { UiSlice } from "./slices/ui";

/**
 * An optimistic switch lock: set the moment the user clicks profile / model /
 * mode switch, cleared when the host's snapshot confirms the new value (or
 * after a failsafe timeout). While a lock is held every switch control is
 * disabled, so overlapping switches can't race the in-flight one.
 */
export type PendingOpKind = "profile" | "model" | "mode" | "think";

export interface PendingOp {
  kind: PendingOpKind;
  target: string;
}

/** Transient host notice (rate-limit retry / context-overflow compress). */
export interface ToastItem {
  id: number;
  level: "info" | "warning" | "error";
  message: string;
  /** When set, the WebView renders a live countdown to this absolute epoch-ms
   * deadline (host clock), so the UI stays in sync with the host's actual wait. */
  countdownDeadline?: number;
  /** Host marks the pill display-only: rendered without click-to-dismiss. */
  displayOnly?: boolean;
  /** Host-assigned id (matches the wire `toastId`); used by `dismissToast`. */
  toastId?: number;
  /** Host owns this pill's lifetime (auto-compress notice): never auto-dismissed
   * by the WebView — removed only when the host sends `dismissToast`. */
  persistent?: boolean;
  /** No auto-dismiss timer, but the user may close it locally (auto-memory
   * candidate notice). Distinct from `persistent`, which renders non-clickable. */
  sticky?: boolean;
  /** M1 P0-6: inline action button (e.g. 立即压缩 on the context-warning
   * pill). Clicking sends `toastAction` with the actionId + host toastId. */
  action?: ToastAction;
  /** Multiple inline buttons on one pill (e.g. 等待 / 接管 on the QQ lease
   * conflict card). Takes precedence over the single `action` when present. */
  actions?: ToastAction[];
  /** Decision-card notices (auto-memory candidates) list what would be written
   * before the review dialog opens; absent = plain pill. */
  preview?: { text: string; scope: "global" | "project" }[];
}

/**
 * The public store shape. Composed from the domain slices; `useChat` remains a
 * `create<ChatStore>()` store so every `useChat((s) => s.x)` subscription and
 * every import site keeps its exact type.
 */
export type ChatStore =
  & SessionSlice
  & SuperSlice
  & QqSlice
  & SettingsSlice
  & UiSlice
  & ToastSlice
  & HostSlice;

export type StoreGetter = StoreApi<ChatStore>["getState"];
export type StoreSetter = StoreApi<ChatStore>["setState"];
