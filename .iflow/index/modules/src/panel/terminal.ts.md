## Responsibility
通过 VS Code shell-integration API 增量录制集成终端命令输出并管理 iFlow 终端复现执行。

## Coupled files
依赖 vscode 运行时窗口事件；大纲未列具体内部路径。

## Contract
导出 TerminalRecorder 单例获取与释放函数、openInTerminal 及测试重置辅助函数。

## Invariants
最多保留 20 条命令记录，单条输出上限 65536 字符，旧版编辑器缺 API 时降级提示。