## Responsibility
渲染 ask_user_question 卡片。每题一节选项（单选 radio、多选 checkbox）加「其他」自由文本，并负责提交或忽略答案。

## Coupled files
- webview/src/components/QuestionCard.tsx

## Contract
- 导出 QuestionCard({ pending, active })；pending 类型为 PendingQuestionsUi。
- 提交时发送 answerQuestions，携带 pending.id 与以 header 为键的 answers。
- 忽略时发送 answers: {}，代理按「无答案」继续。

## Invariants
