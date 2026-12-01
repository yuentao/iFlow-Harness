## Responsibility
`ask_user_question` 卡片：封装 `QuestionBody`，处理提交、放弃、倒计时与键盘快捷键。
## Coupled files
使用 `webview/src/components/QuestionBody.tsx`；依赖 `shared/messages` 的 `PendingQuestionsUi`。
## Contract
导出 `QuestionCard`；接收 `pending`、`active`；发送 `answerQuestions`，答案表来自 `QuestionBody` 回调。
## Invariants
回答按钮不受 streaming 限制；远程接续时冻结作答；埋入卡不响应 ESC。