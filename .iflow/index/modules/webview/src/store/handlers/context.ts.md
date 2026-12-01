## Responsibility
Defines the narrow store context and host-message handler type used by handler modules.

## Coupled files
webview/src/store/handlers/index.ts; shared/messages; ../types.

## Contract
Exports HandlerCtx and HostMessageHandler. Handler returns true when it claims a message.

## Invariants
Claimed but rejected messages still return true. Unclaimed messages return false. applyHostMessage remains a dispatcher.