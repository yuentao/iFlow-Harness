import type { HostToWebview } from "../../shared/messages";

/** A webview-side consumer of a Host→Webview message. */
export type HostMessageHandler = (msg: HostToWebview) => void;

type WindowListener = (event: MessageEvent<HostToWebview>) => void;

/**
 * The single Host→Webview ingress: one `window` `message` listener for the
 * whole webview, owned here instead of being re-registered by every card.
 *
 * Ordering mirrors the old world: the store sink is installed once at startup
 * (so it was the first window listener), component subscribers arrive as their
 * effects mount, and each type is delivered to its subscribers in registration
 * order. The listener is created lazily and removed again once the sink and all
 * subscribers are gone, so tests that render a single component still get a
 * listener without having to call `setupHostListener()`.
 */
const handlers = new Map<string, Set<HostMessageHandler>>();
/** A type we have subscribed to at least once is never "unknown" — late
 * replies can legitimately arrive after their card unmounts. */
const seenTypes = new Set<string>();
let sink: HostMessageHandler | null = null;
let listener: WindowListener | null = null;

function dispatch(event: MessageEvent<HostToWebview>): void {
  const msg = event.data;
  if (!msg) return;
  // Store first, then per-type subscribers — the historical listener order.
  sink?.(msg);
  const type = (msg as { type?: string }).type;
  if (!type) return;
  const subscribers = handlers.get(type);
  if (!subscribers) return;
  // Snapshot: a handler may unsubscribe itself or another handler for this type.
  for (const handler of [...subscribers]) {
    // Native `addEventListener` isolates listeners: one throwing listener never
    // prevents the remaining ones from running. Keep that semantic here — log
    // the failure with the message type, then continue to the next subscriber.
    try {
      handler(msg);
    } catch (error) {
      console.error(`[host-message-bus] subscriber for "${type}" threw`, error);
    }
  }
}

function ensureListener(): void {
  if (listener) return;
  listener = dispatch;
  window.addEventListener("message", listener);
}

function stopListenerIfIdle(): void {
  if (!listener || sink) return;
  for (const subscribers of handlers.values()) {
    if (subscribers.size > 0) return;
  }
  window.removeEventListener("message", listener);
  listener = null;
}

/** Used by the store tripwire: a type with a live (or previously live)
 * subscriber is expected here, even if its card has since unmounted. */
export function isKnownHostMessageType(type: string): boolean {
  return seenTypes.has(type) || (handlers.get(type)?.size ?? 0) > 0;
}

/** Register a per-type handler; returns an idempotent disposer for unmount. */
export function subscribeHostMessage(type: string, handler: HostMessageHandler): () => void {
  let subscribers = handlers.get(type);
  if (!subscribers) {
    subscribers = new Set();
    handlers.set(type, subscribers);
  }
  subscribers.add(handler);
  seenTypes.add(type);
  ensureListener();
  let active = true;
  return () => {
    if (!active) return;
    active = false;
    const current = handlers.get(type);
    if (!current) return;
    current.delete(handler);
    if (current.size === 0) handlers.delete(type);
    stopListenerIfIdle();
  };
}

/**
 * Install the store's `applyHostMessage` as the first consumer. Called once by
 * `setupHostListener()`; the returned disposer removes the single window
 * listener (together with the last subscriber) on teardown.
 */
export function installHostMessageSink(handler: HostMessageHandler): () => void {
  sink = handler;
  ensureListener();
  let active = true;
  return () => {
    if (!active) return;
    active = false;
    if (sink === handler) sink = null;
    stopListenerIfIdle();
  };
}
