import type { HostToWebview, WebviewToHost } from "../../../../shared/messages";

/**
 * Transport/dispatcher contract. `send` debounces outgoing messages and
 * `applyHostMessage` is the single ingress dispatcher. Both stay implemented
 * in the root store: they close over the resolved `vscode` host API and the
 * ordered handler chain, so relocating them would only add an injection
 * indirection without changing any behaviour.
 */
export interface HostSlice {
  applyHostMessage: (msg: HostToWebview) => void;
  send: (msg: WebviewToHost) => void;
}
