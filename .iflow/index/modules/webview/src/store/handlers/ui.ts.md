## Responsibility
Pure UI effects: editor theme and aurora intensity, sound cues, and host-owned `/init` running flag.
## Coupled files
Uses `webview/src/store/runtime.ts`; imports `webview/src/store/handlers/context.ts`.
## Contract
Exports `handleUiMessage: HostMessageHandler`; handles `initIndexProgress`, `theme`, and `playSound`.
## Invariants
`initIndexRunning` is true only for active, running, non-skipped progress. Aurora opacity clamps to 0-100.