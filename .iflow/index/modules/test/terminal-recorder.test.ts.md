# test/terminal-recorder.test.ts

## Responsibility
覆盖 `TerminalRecorder` 的输出采集、上限截断、记录数上限、命令提取与终端打开、报告构建。

## Coupled files
- `src/panel/terminal.ts`
- `shared/context-source.ts`
- `shared/session-state.ts`
- `test/vscode-stub.ts`

## Contract
以可控异步迭代流伪造 `ShellExecution`，断言 `snapshot()`、`TERMINAL_RECORD_MAX`、`TERMINAL_OUTPUT_MAX_CHARS` 与 `buildTerminalReport`、`extractRerunnableCommand` 的输出。

## Invariants
输出超过 `TERMINAL_OUTPUT_MAX_CHARS` 被截断；记录数受 `TERMINAL_RECORD_MAX` 限制；测试结束后需重置 recorder 单例。
