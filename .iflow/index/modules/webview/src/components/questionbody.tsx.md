## Responsibility
渲染提问卡的题目与选项，支持单选、多选、自由文本作答与倒计时提示，供主会话卡片和子会话看板共用。

## Coupled files
`shared/messages`（UserQuestion 类型）、`./ui`（Button、OptionCard、OptionGroup、TextInput）、`../i18n`、`lucide-react`。

## Contract
导出 `QuestionBody` 组件与 `QuestionAnswerMap` 类型；props 为 `questions`、`disabled`、`onAnswersChange`、`onSubmit`；答案表按 `header` 索引。

## Invariants
自由文本优先于勾选；`header` 是 wire 取值键；选项副文案超过 30 字符时改为单列全宽；答案变化经回调上报，不用 effect。