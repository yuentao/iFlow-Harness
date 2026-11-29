import { useEffect, useRef } from "react";
import type { HostToWebview } from "../../shared/messages";
import { subscribeHostMessage } from "./host-message-bus";

/**
 * Subscribe to one Host→Webview message type for the lifetime of the caller.
 *
 * The handler is kept in a ref and refreshed on every render, so a component
 * closing over changing state/refs registers exactly once per mount instead of
 * tearing down and re-adding a `window` listener on every render. Unmount runs
 * the disposer; multiple subscribers of the same type are called in
 * registration order.
 */
export function useHostMessage<T extends HostToWebview["type"]>(
  type: T,
  handler: (msg: Extract<HostToWebview, { type: T }>) => void,
): void {
  const handlerRef = useRef(handler);
  handlerRef.current = handler;
  useEffect(
    () =>
      subscribeHostMessage(type, (msg) => {
        handlerRef.current(msg as Extract<HostToWebview, { type: T }>);
      }),
    [type],
  );
}
