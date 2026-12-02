## Responsibility
Slash-command popup rendering all prefix matches with keyboard navigation driven by Composer. Returns null when `matches` is empty.

## Coupled files
`webview/src/components/Composer.tsx` owns `onKeyDown` and passes `activeRef`. Uses `SlashCommand` from `shared/messages` and `webview/src/i18n`.

## Contract
Props: `matches: SlashCommand[]`, `activeIndex`, `activeRef`, `onPick(name)`. Also exports `ComposerSlashMenuProps`.

## Invariants
Rows use `onMouseDown` preventDefault to avoid blurring the textarea. Only the active row gets `activeRef`. Command name is truncatable and the `Tab 补全` hint shows only on the active row.