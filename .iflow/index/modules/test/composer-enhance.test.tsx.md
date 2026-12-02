## Responsibility
覆盖 Composer 魔棒（提示词增强）按钮的请求发送与结果回填。

## Coupled files
`webview/src/components/Composer`, `webview/src/store`, `webview/src/i18n`, `webview/src/components/ui`, `test/helpers/store-mock`, `shared/messages`。

## Contract
mock `ui` 的 Dropdown 渲染 trigger(false)；从 send 调用的 enhancePrompt 取 requestId 回包。

## Invariants
回包按 requestId 写回 textarea 文本；mock store 仅暴露 send 与 notify。