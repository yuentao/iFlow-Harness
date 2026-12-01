## Responsibility
`@` 提及弹层组件。先渲染 source-action 行（problems/git/terminal/url），再渲染文件或文件夹命中项。

## Coupled files
依赖 `../../../shared/messages` 的 `FileHitUi` 类型、`../i18n` 的 `t`、`lucide-react` 图标与 `react`。

## Contract
导出 `MentionSourceAction`、`ComposerMentionMenuProps`、`ComposerMentionMenu`。`mentionQuery` 为 `null` 时返回 `null`。

## Invariants
`mentionActiveRef` 仅挂到 `mentionIndex` 对应行。source 行 `onMouseDown` 先 `preventDefault` 再调用 `onSource`，不插入文本。
