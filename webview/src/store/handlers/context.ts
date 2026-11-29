import type { HostToWebview } from "../../../../shared/messages";
import type { StoreGetter, StoreSetter } from "../types";

/**
 * The narrow store surface a host-message handler needs. Handlers are pure
 * dispatch targets: they take `(ctx, msg)` and return `true` when the message
 * belongs to their domain (including "claimed but rejected" cases such as a
 * stale requestId), `false` otherwise. `applyHostMessage` stays a dispatcher.
 */
export interface HandlerCtx {
  get: StoreGetter;
  set: StoreSetter;
  /** Drop the optimistic-switch failsafe timer (snapshot/blockPatch confirm). */
  clearPendingTimer: () => void;
  /** Ask the host for a full snapshot (unanchorable blockPatch). */
  requestResync: () => void;
}

export type HostMessageHandler = (ctx: HandlerCtx, msg: HostToWebview) => boolean;
