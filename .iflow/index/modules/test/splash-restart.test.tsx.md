## Responsibility
Covers the splash screen 「重启内核」 escape hatch: the click sends `restartCli`, and a `connectEpoch` bump re-anchors the elapsed timer.

## Coupled files
`webview/src/App.tsx`, `webview/src/store.ts`, `webview/src/i18n.ts`, `shared/messages.ts`

## Contract
Runs under jsdom with a mocked store exposing `useChat`/`send`/`getState`. Fixture state stays `status === "connecting"`. Waits past the 30s patience threshold before interacting with `.splash button`.

## Invariants
A host restart keeps `status === "connecting"`; only `connectEpoch` distinguishes the superseded boot. Epoch bump clears seconds and patience hint and relabels as 「正在重新启动内核 …」.
