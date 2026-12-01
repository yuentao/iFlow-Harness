## Responsibility
Renders turn-end next-step suggestions as a loading pill and candidate-word chips; click inserts at caret.

## Coupled files
Imports i18n and ui helpers; uses lucide-react icons.

## Contract
Exports ComposerSuggestions and its props type; props: suggestions, loading, hidden, remoteTakeover, onDismiss, onApply.

## Invariants
Loading pill shows when loading and no suggestions; chips show when suggestions exist; remoteTakeover collapses row.