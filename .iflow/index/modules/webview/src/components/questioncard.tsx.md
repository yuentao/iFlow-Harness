# webview/src/components/QuestionCard.tsx

## Responsibility
ask_user_question 卡片：按题渲染选项与自由文本输入，并提交答案或放弃作答。

## Coupled files
- `webview/src/components/QuestionBody.tsx`
- `webview/src/components/ui.tsx`
- `webview/src/store.ts`
- `shared/messages.ts`
- `webview/src/i18n.ts`

## Contract
- 导出 `QuestionCard({ pending, active })`。
- 提交发送 `answerQuestions`，携带 `id` 与 `answers`。
- 放弃时发送空答案表 `answerQuestions`。

## Invariants
