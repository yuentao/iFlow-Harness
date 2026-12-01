## Responsibility
描述 /init 生成 AI 优先、可索引文档的目标、结构与增量规则。
## Coupled files
src/panel/panel.ts、src/memory/knowledge.ts、src/memory/files.ts。
## Contract
定义 .iflow/index/ 目录、manifest 字段、模块卡、symbols、deps、incomplete。
## Invariants
机器优先、确定性、幂等、增量、单一真源；上层不复制下层内容。