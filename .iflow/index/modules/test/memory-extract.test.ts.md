## Responsibility
覆盖 `src/memory/extract` 的对话摘录、候选解析与事实归一化。

## Coupled files
依赖 `shared/messages.js` 的 `Block` 类型。

## Contract
`buildExtractionConversation` 保留最近用户/助手文本并遵守 `maxInputChars`。

## Invariants
工具块与系统提示被跳过；过短、过长、低置信与重复候选被丢弃。