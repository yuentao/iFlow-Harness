## Responsibility
端到端验证 ChatPanel 内部纯文本补全经共享工厂发往真实本地网关。

## Coupled files
依赖 vitest、node 内置模块与 vscode；覆盖 ChatPanel 与 PanelServices。

## Contract
覆盖 ChatPanel.completeInternalPrompt；记录请求体并返回 SSE 内容 OK。

## Invariants
使用真实本地网关而非模块 mock；请求体来自共享工厂；每个内部纯文本任务走同一叶子。