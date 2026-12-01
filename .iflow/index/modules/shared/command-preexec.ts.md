## Responsibility
自定义斜杠命令 !{cmd} 预执行标记识别模块，零 node:/vscode 依赖且不直接访问文件系统。

## Coupled files
`shared/skill-scan.ts`

## Contract
导出 commandRoots、hasCommandPreexec、parseSlashCommandName、commandFileCandidates、findCommandPreexec。

## Invariants
commandRoots 按覆盖优先级返回 project 先于 global；PREEXEC_RE 为 /!\{[^}]*\}/。