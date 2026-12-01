## Responsibility
识别自定义命令模板中的 `!{cmd}` 预执行片段并解析命令文件候选路径。

## Coupled files
零 `node:`/`vscode` 导入；宿主注入 `readFile`。

## Contract
导出 `CommandScope`、`CommandRoot`、`commandRoots`、`hasCommandPreexec`、`parseSlashCommandName`、`commandFileCandidates`、`CommandPreexecLookup`、`findCommandPreexec`。

## Invariants
不直接触碰文件系统；命令名无法解析时不阻断；项目命令根优先于全局命令根。