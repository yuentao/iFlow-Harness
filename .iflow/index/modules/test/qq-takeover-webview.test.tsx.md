## Responsibility
验证底部输入区远程接续开关与冻结；Composer 输入/发送、审批卡、提问卡决策按钮禁用。
## Coupled files
webview/src/components/Composer、webview/src/components/ApprovalCard、webview/src/components/QuestionCard。
## Contract
mock store；渲染组件；点击开关发 qqTakeover start/stop。
## Invariants
开关本身仍可关闭；MessageList 保持可滚动只读。