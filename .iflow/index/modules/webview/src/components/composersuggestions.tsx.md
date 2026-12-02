## Responsibility
Turn-end next-step suggestions: loading pill and candidate-word chips.

## Coupled files
Imports `lucide-react`, `../i18n`, `./ui`.

## Contract
Exports `ComposerSuggestionsProps`, `ComposerSuggestions`; props include `suggestions`, `suggestionsLoading`, `suggestionsHidden`, `onApply`, `onDismiss`.

## Invariants
Loading pill shows only with no suggestions and row not hidden; clicks call `onApply`; close calls `onDismiss`.