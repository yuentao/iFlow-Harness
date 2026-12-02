## Responsibility
@-mention popup listing source-action rows (@problems/@git/@terminal/@url) then file/folder hits. Renders nothing while `mentionQuery` is null.

## Coupled files
`webview/src/components/Composer.tsx` owns the textarea keyboard navigation and `mentionActiveRef` scrolling. Uses `shared/messages` types and `webview/src/i18n`.

## Contract
Props: `mentionQuery`, `sourceActions`, `mentionKind`, `mentionHits`, `mentionIndex`, `mentionActiveRef`, `mentionSearching`, `onSource(kind)`, `onHit(path)`. Also exports `MentionSourceAction` and `ComposerMentionMenuProps`.

## Invariants
Source rows precede hit rows in `mentionIndex` order. Row buttons use `onMouseDown` preventDefault so textarea focus is kept. Directory hits render the parent dir from `hit.path`.