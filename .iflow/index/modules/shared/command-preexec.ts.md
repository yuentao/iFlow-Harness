## Responsibility
识别自定义命令模板中的 !{cmd} 预执行片段，并按作用域定位命令文件。

## Coupled files

## Contract
导出 commandRoots、hasCommandPreexec、parseSlashCommandName、commandFileCandidates、findCommandPreexec。

## Invariants
命令根为项目优先、全局在后；命令名须匹配安全字符集；无法解析到文件的命令不阻断。
