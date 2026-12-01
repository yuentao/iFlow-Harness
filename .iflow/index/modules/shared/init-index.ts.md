## Responsibility
定义项目索引 schema、作用域配置解析、FRAS 卡片校验、别名映射、中心性排序与增量漂移计算。

## Coupled files
节选未包含导入列表；无可见仓库内文件依赖。

## Contract
导出 INIT_INDEX_SCHEMA_VERSION(3)、CARD_SECTION_TITLES、INDEX_TOKEN_BUDGETS 及索引辅助函数。

## Invariants
模块 id 与路径一致且不含行号；卡片须包含四个固定 FRAS 标题；未见完整实现体。