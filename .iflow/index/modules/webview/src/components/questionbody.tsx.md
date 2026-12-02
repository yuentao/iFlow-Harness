# webview/src/components/QuestionBody.tsx

## Responsibility
题目与选项渲染：主会话提问卡与子会话看板共用的唯一实现。

## Coupled files
- `webview/src/components/ui.tsx`
- `shared/messages.ts`
- `webview/src/i18n.ts`

## Contract
- 导出 `QuestionBody({ questions, disabled, onAnswersChange, onSubmit })` 与 `QuestionAnswerMap`。
- 答案表按 `header` 索引，可选值为字符串或字符串数组。
- 每次作答变化通过 `onAnswersChange` 回调上报。

## Invariants
