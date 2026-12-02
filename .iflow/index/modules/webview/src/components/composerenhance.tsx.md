## Responsibility
Enhance Prompt hook. Sends draft to host and fills back rewrite; second click undoes.

## Coupled files
Imports `../../../shared/messages`, `../i18n`, `../use-host-message`, `react`.

## Contract
Exports `ComposerEnhanceParams`, `ComposerEnhanceState`, and `useComposerEnhance`.

## Invariants
Re-click cancels in-flight request. Replies for edited draft or changed session are discarded.