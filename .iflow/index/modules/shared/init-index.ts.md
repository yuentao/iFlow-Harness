## Responsibility
定义初始化索引的 schema、token 预算、scope 配置解析与顶层目录分组。

## Coupled files
摘录中未见外部 import。

## Contract
导出 INIT_INDEX_SCHEMA_VERSION、CARD_SECTION_TITLES、INDEX_TOKEN_BUDGETS、parseIndexScopeConfig、normalizeRepoPath、groupEntriesByTopDir 等。

## Invariants
schema 版本固定为 2；所有路径先经 normalizeRepoPath 归一。