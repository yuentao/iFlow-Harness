## Responsibility
验证 TerminalRecorder 记录 shell 执行输出、截断与报告生成。
## Coupled files
src/panel/terminal.js、shared/session-state.js、shared/context-source.js、test/vscode-stub.js
## Contract
覆盖异步输出流、快照、输出上限、openInTerminal、单例与报告构建。
## Invariants
输出超限保留头部并标记截断；记录数受 TERMINAL_RECORD_MAX 限制；报告含可重跑命令。