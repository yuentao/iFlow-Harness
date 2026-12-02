## Responsibility
`.iflow/index/` 索引的共享类型与纯工具：路径规范化、分组、中心性排序、卡片章节校验、别名、哈希与漂移计算。

## Coupled files
（本批 excerpt 未列出 import 行）

## Contract
导出 `INIT_INDEX_SCHEMA_VERSION`（4）、`CARD_SECTION_TITLES`、`INDEX_TOKEN_BUDGETS`、`parseIndexScopeConfig`、`makeModuleId`、`makeSymbolId`、`hashContent`、`computeInputFingerprint`、`computeIndexDrift` 等。

## Invariants
模块 id 由仓库相对路径派生，行号不参与 id。
缺失 FRAS 章节的卡片由 `missingCardSections` 检出并被静态卡替换。
