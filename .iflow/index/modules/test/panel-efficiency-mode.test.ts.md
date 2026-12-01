## Responsibility
测试 ChatPanel 的效率模式提示词选择与隐藏子会话回合。
## Coupled files
ChatPanel、PanelServices、EFFICIENCY_STEADY_PROMPT、EFFICIENCY_TURBO_PROMPT、vscode-stub。
## Contract
检查多轮 prompt 文本、regenerate 与 sendPrompt 隐藏标记。
## Invariants
steady/turbo 提示词出现在预期回合；隐藏子会话状态不呈现为用户消息。