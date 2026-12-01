## Responsibility
测试 ChatPanel 的编辑重发与 regenerate 流程。
## Coupled files
ChatPanel、PanelServices、shared messages、vscode-stub。
## Contract
覆盖 sendPrompt、regenerate、confirmAndRestoreCheckpointFiles 与子会话派发。
## Invariants
用户文本保留在 prompt 历史；checkpoint 恢复被调用；子会话回填被派发。