## Responsibility
覆盖 Composer 输入框的提示词历史上下键翻页。

## Coupled files
`webview/src/components/Composer`, `webview/src/store`, `webview/src/i18n`, `webview/src/components/ui`, `test/helpers/store-mock`, `shared/messages`。

## Contract
makeState 由 blocks 的 user 文本构造历史；key() 派发 keydown；断言 textarea 值。

## Invariants
历史按 activeSessionId 隔离；翻页后输入框取到对应提示词。