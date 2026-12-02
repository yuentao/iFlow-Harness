## Responsibility
WebView store runtime: UI scale application, default host settings, timing constants, shared `rt` object, and audio cue helpers.

## Coupled files
`shared/messages`

## Contract
Exports `applyUiScale`, `DEFAULT_HOST_SETTINGS`, `SEND_DEBOUNCE_MS`, `PENDING_TIMEOUT_MS`, `RESYNC_THROTTLE_MS`, `LOCAL_TOAST_MS`, `rt`, `superProfilePointerCleared`, `unlockAudio`, `playCue`.

## Invariants
`applyUiScale` sets `--ui-font-scale` and `--ui-density` on `document.documentElement`. Unknown values fall back to `standard`.
