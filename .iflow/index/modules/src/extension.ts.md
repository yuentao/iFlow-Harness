## Responsibility
负责 VS Code 扩展激活与停用，初始化 ChatPanel、终端录制及扩展命令与聊天参与者。

## Coupled files
src/panel/panel.ts, src/panel/terminal.ts, src/acp/jsonrpc.ts

## Contract
导出 activate 与 deactivate，注册 iflow.* 命令与 chatParticipant 并转发选区/对话。

## Invariants
激活时执行 warmStart 预热与未注册设置检查，停用时通过模块级 panel 引用清理 CLI。