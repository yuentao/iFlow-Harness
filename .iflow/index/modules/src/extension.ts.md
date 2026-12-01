## Responsibility
VS Code 扩展入口：激活聊天面板、命令、选择捕获与 CLI 预热。

## Coupled files
`src/panel/panel.js`、`src/panel/terminal.js`、`src/acp/jsonrpc.js`。

## Contract
导出 activate、deactivate；注册 iflow.openPanel、iflow.restartCli 等命令。

## Invariants
激活时创建 ChatPanel；warmStart、prefetchSuperWorkspace、sweepStaleAttachments 均 fire-and-forget。