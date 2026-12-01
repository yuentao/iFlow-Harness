## Responsibility
描述 `/init` 从单文件 AGENTS.md 升级为 `.iflow/index/` 机器优先索引的设计方案。

## Coupled files
引用 src/panel/panel.ts、src/memory/knowledge.ts、src/acp/complete.ts、shared/context-window.ts。

## Contract
定义根索引、模块卡、symbols.md、deps.md、incomplete.md 与 manifest.json 的角色和约束。

## Invariants
同一输入同输出；结构化事实单一真源；未变更节点原样复用。