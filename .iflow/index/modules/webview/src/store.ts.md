## Responsibility
Zustand chat store: exports `useChat` and `setupHostListener`; bundles a mock host harness for standalone webview development.

## Coupled files
`webview/src/store/types.ts`
`shared/messages`
`webview/src/store/handlers/index.ts`

## Contract
`useChat` is created with `create<ChatStore>()((set, get, api) => ...)`. `setupHostListener(): () => void` returns a disposer for the single host-message listener and audio unlock listeners.

## Invariants
Re-exports `PendingOpKind` and `ToastItem` from `./store/types`. Mock host broadcasts snapshots and `blockPatch` messages with monotonically increasing block versions.