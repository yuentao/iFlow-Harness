## Responsibility
验证 ChatPanel 在效率模式下的系统提示注入，覆盖多轮、regenerate 与隐藏子会话状态报告。

## Coupled files
`src/panel/panel.ts`、`prompts/index.ts`、`test/vscode-stub.ts`

## Contract
发送普通消息并检查 prompt 文本是否使用 EFFICIENCY_STEADY_PROMPT 或 EFFICIENCY_TURBO_PROMPT；断言 regenerate 后的调用。

## Invariants
隐藏子会话状态报告通过 sendPrompt 的额外参数发送；真实消息与隐藏报告都经 sendPrompt 进入 prompt 调用。