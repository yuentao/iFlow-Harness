## Responsibility
Pure UI effects: editor theme, aurora intensity, sound cues, and host `/init` running flag.

## Coupled files
- `webview/src/store/runtime.ts`

## Contract
Exports `handleUiMessage: HostMessageHandler`. Handles `initIndexProgress`, `theme`, and `playSound`.

## Invariants
`initIndexRunning` true only when active, running, not skipped. Failed/skipped unlock. Aurora opacity clamped 0–100.