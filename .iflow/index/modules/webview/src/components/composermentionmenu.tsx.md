## Responsibility
@-mention popup: source-action rows first, then file/folder hits.

## Coupled files
Imports `react`, `lucide-react`, `../../../shared/messages`, `../i18n`.

## Contract
Exports `MentionSourceAction`, `ComposerMentionMenuProps`, `ComposerMentionMenu`.

## Invariants
Returns null when `mentionQuery` is null; active row ref supports scrolling.