## Responsibility
提供输入框的 ↑/↓ 历史召回逻辑，并处理会话切换重置。
## Coupled files
未在摘录中确认直接耦合的已变更文件。
## Contract
导出 useComposerHistory；返回 histIndex、histDraft、histEntryRef、editedRecall、recallHistory。
## Invariants
历史按会话隔离；召回时关闭 @-mention 弹窗。