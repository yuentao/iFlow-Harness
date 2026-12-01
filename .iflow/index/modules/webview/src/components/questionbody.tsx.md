## Responsibility
提问卡主体：按 `header` 渲染单选/多选选项、自由文本「其他」，并上报答案表。
## Coupled files
被 `webview/src/components/QuestionCard.tsx` 与 `webview/src/components/SuperAgentBoard.tsx` 复用。
## Contract
导出 `QuestionBody`、`QuestionAnswerMap`；接收 `questions`、`disabled`、`onAnswersChange`、`onSubmit`；答案键为 `header`。
## Invariants
自由文本优先于勾选；选项副文案超过 30 字符时改为单列；单选/多选使用 `OptionGroup` 的 radiogroup/checkboxgroup 语义。