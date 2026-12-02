## Responsibility
面板提示队列单测：覆盖入队与出队、子会话状态汇报回填、停止与取消、批量取消超流体调度。

## Coupled files
`src/panel/panel.ts` — 被测 ChatPanel 与内部方法。
`test/vscode-stub.ts` — 扩展上下文与配置桩。

## Contract
handleWebviewMessage 驱动 sendPrompt。toasts 数组与 store.getState().queue 断言可观测行为。

## Invariants
清理临时目录时容忍 ENOTEMPTY / EEXIST / EBUSY / EPERM。停止流程经 client.cancel 与取消回调桩控制。
