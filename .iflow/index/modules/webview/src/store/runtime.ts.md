## Responsibility
WebView runtime singletons, UI scale CSS variables, host settings defaults, timers, and audio cues.

## Coupled files

## Contract
Exports `rt`, `DEFAULT_HOST_SETTINGS`, timings, `applyUiScale`, `superProfilePointerCleared`, `unlockAudio`, `playCue`.

## Invariants
`applyUiScale` sets `--ui-font-scale` and `--ui-density`. Defaults mirror package defaults. Audio cues use Web Audio.