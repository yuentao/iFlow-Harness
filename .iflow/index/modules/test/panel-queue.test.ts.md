## Responsibility
面板队列与轮次测试；覆盖 sendPrompt 入队、回填、子会话状态、停止与 cancelAll 收尾。
## Coupled files
使用 ChatPanel、PanelServices、SuperAgentManager、QueuedPromptUi 与 vscode 桩。
## Contract
仅测试文件；Vitest；通过 PanelInternals 访问队列与停止内部状态。
## Invariants
发送/回填/停止均用 vi.fn 桩；toast 与 store 状态断言；临时 storageDir 清理容忍 ENOTEMPTY 等错误。