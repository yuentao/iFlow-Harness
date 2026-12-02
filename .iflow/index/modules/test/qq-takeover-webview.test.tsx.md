## Responsibility
验证底部输入区与卡片在远程接管态的冻结与关闭接续出口。

## Coupled files
`webview/src/components/Composer.tsx`
`webview/src/components/ApprovalCard.tsx`
`webview/src/components/QuestionCard.tsx`
`webview/src/components/MessageList.tsx`
`webview/src/components/SuperAgentBoard.tsx`

## Contract
仅 `qqSettings.enabled` 时渲染开关，点击发 `qqTakeover` start/stop。`remoteTakeover` 真时输入与发送及决策按钮禁用，开关本身仍可关闭。

## Invariants
转录区 MessageList 不受冻结，仍可滚动只读。jsdom 环境。
