## Responsibility
“记住这条”快捷添加对话框。预填助手消息文本。选择作用域并写入记忆事实。

## Coupled files
摘录未显示同批文件引用。

## Contract
导出 `MemoryQuickAdd`。接收 `request` 与 `onClose`。通过 `appendMemoryFact` 写入。以 `requestId` 匹配 `memorySaved` 回执。

## Invariants
文本上限 2000 字符。保存超时 15 秒。失败保留对话框。其他卡片回执被忽略。