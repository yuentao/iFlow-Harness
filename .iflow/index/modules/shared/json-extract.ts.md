## Responsibility
从内部 LLM 回复中提取 JSON 对象并修复常见畸形。

## Coupled files
摘录未显示导入；供各回复解析器复用。

## Contract
导出 `JsonRepair`、`DigObjectResult`、`digObjectDetailed`、`digObject`。

## Invariants
纯字符串处理，无运行时依赖；按固定顺序尝试围栏、平衡扫描、引号、尾逗号、截断修复。