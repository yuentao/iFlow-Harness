# webview/src/components/ComposerHistory.tsx

## Responsibility
`useComposerHistory` hook providing shell-style ↑/↓ prompt-history recall for the composer textarea, including draft preservation.

## Coupled files
`webview/src/components/Composer.tsx`.

## Contract
Exports `ComposerHistoryParams`, `ComposerHistoryState`, `useComposerHistory`. Returns `histIndex`, `histDraft`, `histEntryRef`, `editedRecall`, `recallHistory(dir)`.

## Invariants
History read imperatively via `getUserHistory` to avoid re-rendering on block patches. History resets on session change. Recall writes the textarea directly after closing the @-mention popup.
