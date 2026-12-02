## Responsibility
定义 /init 生成 AI 优先、可增量更新索引文档集合的设计方案。

## Coupled files
调研引用 src/panel/panel.ts、src/memory/knowledge.ts 与 prompts/system-prompt.md。

## Contract
仅描述目标、原则与索引目录结构约定，不含实现代码。

## Invariants
结构化事实单一落点，按内容哈希增量更新，上层摘要仅作指针。