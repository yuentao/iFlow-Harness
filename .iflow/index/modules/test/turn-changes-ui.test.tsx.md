## Responsibility
`TurnChanges` 组件的 jsdom 渲染测试：摘要计数、打开文件、单文件回退、整轮回滚与帮助按钮。

## Coupled files
- `webview/src/components/TurnChanges.tsx`
- `webview/src/store.ts`
- `shared/messages.ts`
- `webview/src/i18n.ts`

## Contract
通过 `useChat` 注入 `send` mock，向 window 派发 `turnChanges` 消息；断言发送 `requestTurnChanges`、`openLocation`、`revertTurnFile`。

## Invariants
`requestId` 不匹配的响应被忽略；`+533`/`−6` 汇总与 `2 个文件已更改`、`部分回退`、`2 次修改` 文案稳定；不渲染 diff 面板。