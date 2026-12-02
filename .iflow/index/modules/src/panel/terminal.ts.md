## Responsibility
集成终端命令录制（shell 集成 API 运行时探测）与 `openInTerminal` 打开/重跑命令。

## Coupled files
`src/panel/panel.ts`, `shared/messages.ts`

## Contract
导出 `TerminalRecorder`、`getTerminalRecorder`、`openInTerminal`、`ShellExecutionLike`、`TerminalCommandRecord`、`TERMINAL_RECORD_MAX`、`TERMINAL_OUTPUT_MAX_CHARS`。

## Invariants
录制器为扩展生命周期单例，仅 `snapshot()` 供面板读取；输出按 `TERMINAL_OUTPUT_MAX_CHARS` 截断。