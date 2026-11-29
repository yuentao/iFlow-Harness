import type { HostMessageHandler } from "./context";
import { handleQqMessage } from "./qq";
import { handleSessionMessage } from "./session";
import { handleSettingsMessage } from "./settings";
import { handleSuperMessage } from "./super";
import { handleToastMessage } from "./toast";
import { handleUiMessage } from "./ui";

/**
 * Ordered host-message handlers. The order mirrors the original
 * `applyHostMessage` if-chain (session → super → qq → settings → ui → toast).
 * Message types are disjoint, so the order is documentation of intent rather
 * than a correctness dependency — but it is preserved to keep the refactor
 * behaviour-identical.
 */
export const hostMessageHandlers: HostMessageHandler[] = [
  handleSessionMessage,
  handleSuperMessage,
  handleQqMessage,
  handleSettingsMessage,
  handleUiMessage,
  handleToastMessage,
];
