## Responsibility
Prompt-history hook for composer textarea. Implements shell-style up and down recall.

## Coupled files
Imports `react`.

## Contract
Exports `ComposerHistoryParams`, `ComposerHistoryState`, and `useComposerHistory`.

## Invariants
History buffer resets on session change. Index -1 means not browsing; draft restores past newest.