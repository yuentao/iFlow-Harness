## Responsibility
覆盖 TerminalRecorder 的 start/end 事件、异步输出流消费、快照上限，以及 openInTerminal 与终端报告。

## Coupled files
src/panel/terminal.ts、shared/session-state.ts、shared/context-source.ts、test/vscode-stub.ts

## Contract
用可控 AsyncIterable 假执行对象；断言 TERMINAL_RECORD_MAX、TERMINAL_OUTPUT_MAX_CHARS 截断与 buildTerminalReport 的输入截断。

## Invariants
每例前重置 recorder 与 stub terminals；`extractRerunnableCommand`、`MAX_TOOL_INPUT_DISPLAY_CHARS` 取自 shared/session-state.ts。
