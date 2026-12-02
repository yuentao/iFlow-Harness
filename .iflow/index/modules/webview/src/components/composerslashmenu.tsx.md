## Responsibility
Slash-command popup lists prefix matches and highlights the active row.

## Coupled files
Imports `react`, `../../../shared/messages`, `../i18n`.

## Contract
Exports `ComposerSlashMenuProps`, `ComposerSlashMenu`; props include `matches`, `activeIndex`, `activeRef`, `onPick`.

## Invariants
Returns null for zero matches; active row ref supports scrolling; command names truncate.