## Responsibility
记录集成终端命令输出，并提供在终端打开/重跑命令。

## Coupled files
未从摘录确认外部耦合路径。

## Contract
导出 TerminalRecorder、getTerminalRecorder、openInTerminal、reset/dispose 测试钩子与上限常量。

## Invariants
录制器为扩展生命周期单例；面板只读 snapshot；旧版编辑器降级为不可用。