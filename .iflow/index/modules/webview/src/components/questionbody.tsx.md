## Responsibility
题目与选项渲染。主会话提问卡与子会话看板共用；支持单选/多选、选项副文案与自由文本。
## Coupled files
`webview/src/components/QuestionCard.tsx`。另依赖 shared messages、i18n、ui。
## Contract
导出 QuestionBody、QuestionAnswerMap；按 question.header 生成 wire 答案表；onAnswersChange 上报；onSubmit 处理 Ctrl/Cmd+Enter。
## Invariants
自由文本优先于勾选；长副文案切单列；上报走事件回调而非 effect，避免回环。