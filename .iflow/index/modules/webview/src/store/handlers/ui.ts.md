## Responsibility
Pure UI effect handler: editor theme with aurora intensity, sound cues, and host-owned `/init` running flag.

## Coupled files
`webview/src/store/runtime.ts`
`webview/src/store/handlers/context.ts`

## Contract
Exports `handleUiMessage: HostMessageHandler`. Handles `initIndexProgress`, `theme`, `playSound`.

## Invariants
`initIndexRunning` is true only when `active && status === "running" && !skipped`. Aurora intensity is clamped to 0–100 into `--aurora-opacity`.
