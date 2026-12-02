## Responsibility
Maps an `InitializingReason` to a localized busy label for the shared `initializing` lock.

## Coupled files
`webview/src/i18n.ts`, `webview/src/initializing-label.ts`

## Contract
Exports `initializingLabel(reason: InitializingReason | null | undefined): string`.

## Invariants
Each reason (`deleteSession`, `deleteMessage`, `rollback`, `restore`) gets its own label; default is 「正在创建新会话…」.
