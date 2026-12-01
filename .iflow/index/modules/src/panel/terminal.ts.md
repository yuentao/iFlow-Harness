## Responsibility
记录集成终端 shell 执行，并在受管终端中打开或重跑命令。

## Coupled files
摘录未确认其他文件路径；运行时依赖 vscode。

## Contract
导出 TerminalRecorder、单例访问器、测试重置、释放函数与 openInTerminal。

## Invariants
最多保留 20 条记录；输出截断至 65536 字符；运行中命令增量读取；旧编辑器降级为不可用。