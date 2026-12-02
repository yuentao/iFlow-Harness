# shared/command-preexec.ts

## Responsibility
识别自定义命令模板中的 `!{cmd}` 预执行片段；由宿主门控与测试共用。

## Coupled files
（本节无引用。）

## Contract
- `commandRoots(home, cwd)`: 返回 global/project 两个命令根，胜者在前（project 覆盖同名 global）。
- `hasCommandPreexec(content)`: 匹配 `!{…}` 标记；`parseSlashCommandName(text)`: 提取安全命令名。
- `commandFileCandidates(name, roots)`: 返回候选文件路径；`findCommandPreexec(input)`: 异步查找并报告是否含预执行。

## Invariants
