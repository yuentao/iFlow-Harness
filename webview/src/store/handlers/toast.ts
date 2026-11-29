import { rt } from "../runtime";
import type { HostMessageHandler } from "./context";

/**
 * Toast domain: host notices share one stack with WebView-local notices.
 * Local ids and host-assigned ids are separate sequences; dismissal matches
 * on the stored `toastId` for host pills, local id for local pills.
 */
export const handleToastMessage: HostMessageHandler = (ctx, msg) => {
  if (msg.type === "toast") {
    const id = ++rt.toastSeq;
    const countdownDeadline = msg.countdownDeadline;
    const persistent = msg.persistent === true;
    const sticky = msg.sticky === true;
    ctx.set((s) => ({
      toasts: [
        ...s.toasts,
        {
          id,
          level: msg.level,
          message: msg.message,
          countdownDeadline,
          displayOnly: msg.displayOnly,
          toastId: msg.toastId,
          persistent,
          sticky,
          action: msg.action,
          actions: msg.actions,
          preview: msg.preview,
        },
      ],
    }));
    // Persistent pills are host-owned (e.g. the auto-compress notice): they
    // stay until the host sends `dismissToast`. Sticky pills (auto-memory
    // candidates) also stay, but the user may close them locally. Countdown
    // toasts live until the host's deadline; others get a clamped default
    // lifetime (5s, host may extend to 15s).
    if (!persistent && !sticky) {
      const duration = countdownDeadline !== undefined
        ? Math.max(0, countdownDeadline - Date.now())
        : Math.min(Math.max(msg.durationMs ?? 5000, 2000), 15_000);
      setTimeout(() => ctx.get().dismissToast(id), duration);
    }
    return true;
  }
  if (msg.type === "dismissToast") {
    // Host ids and WebView-local ids are separate sequences — match on the
    // stored `toastId`, not the local one.
    ctx.set((s) => ({ toasts: s.toasts.filter((t) => t.toastId !== msg.toastId) }));
    return true;
  }
  return false;
};
