## Responsibility
Shared webview runtime constants, default host settings, UI scale application, audio cues, and mutable `rt` state.
## Coupled files
Types from `shared/messages`; imported by store handlers and slices.
## Contract
Exports `applyUiScale`, `DEFAULT_HOST_SETTINGS`, timing constants, `rt`, `superProfilePointerCleared`, `unlockAudio`, `playCue`.
## Invariants
UI font and density scales write CSS variables. `rt` holds timers/sequences used across store slices.