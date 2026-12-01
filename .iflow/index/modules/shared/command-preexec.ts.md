## Responsibility
识别自定义命令模板中的 `!{cmd}` 预执行片段，并解析命令文件候选路径。
## Coupled files
无直接文件依赖；宿主注入 `readFile`。
## Contract
导出 `commandRoots`、`hasCommandPreexec`、`parseSlashCommandName`、`commandFileCandidates`、`findCommandPreexec` 及对应类型。
## Invariants
零 `node:`/`vscode` 导入；命令根 winner-first；无法解析的命令保持不阻断。