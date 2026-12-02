## Responsibility
Turn-end next-step suggestions: loading pill in the chips slot plus candidate-word chips from one dedicated model call.

## Coupled files
Uses `CANVAS_CHIP`, `ICON_INLINE`, `IconButton` from `webview/src/components/ui` and `t` from `webview/src/i18n`.

## Contract
Props: `suggestions`, `suggestionsLoading`, `suggestionsHidden`, `remoteTakeover`, `onDismiss`, `onApply(value)`. Exports `ComposerSuggestionsProps` and `ComposerSuggestions`.

## Invariants
Chip row is hidden when `suggestionsHidden` or `remoteTakeover`. Loading pill only shows while no suggestions exist. Only the close button (or host clearing on send) retires the row.