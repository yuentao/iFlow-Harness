## Responsibility
维护索引 schema、预算、别名、哈希与漂移检测工具。

## Coupled files
摘录未显示本地 import；无确认耦合路径。

## Contract
导出 `INIT_INDEX_SCHEMA_VERSION`、`parseIndexScopeConfig`、`diffIndexEntries`、`computeIndexDrift` 等。

## Invariants
模块 id 由 `makeModuleId` 生成；变更检测使用 FNV-1a 哈希与输入指纹。