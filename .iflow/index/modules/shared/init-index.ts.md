## Responsibility
定义 `.iflow/index/` 初始化协议、预算、路径归一化、别名、哈希与漂移计算。

## Coupled files
摘录未显示导入；服务于索引初始化与增量合并流程。

## Contract
导出 `INIT_INDEX_SCHEMA_VERSION`、`INDEX_TOKEN_BUDGETS`、`parseIndexScopeConfig`、`makeModuleId`、`computeInputFingerprint` 等。

## Invariants
纯工具集合；模块 id 由仓库相对路径生成；行号不参与 id。