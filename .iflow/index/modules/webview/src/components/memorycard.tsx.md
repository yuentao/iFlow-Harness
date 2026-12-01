## Responsibility
记忆设置卡片。展示全局与项目记忆文件及知识文档。支持编辑、保存、整理、生成知识。

## Coupled files
摘录未显示同批文件引用。

## Contract
导出 `MemorySection`。接收 `onHeader`。使用 `useChat` 发送记忆读写消息。保存冲突时显示冲突状态。

## Invariants
事实超过 3 条可折叠。保存需携带 hash。知识生成状态来自 host。编辑路径与 hash 参与校验。