## Responsibility
底部输入区「远程接续」开关的 jsdom 测试：开关仅在 `qqSettings.enabled` 时渲染，点击发 `qqTakeover` start/stop。
## Coupled files
`../webview/src/components/Composer`、`../shared/messages`；依赖 react 与 vitest。
## Contract
`remoteTakeover` 为真时禁用 Composer 输入与发送、审批卡和提问卡决策；开关本身仍可关闭。
## Invariants
转录区 `MessageList` 不受冻结且可滚动；决策按钮禁用；关闭接续出口可用。