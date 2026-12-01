## Responsibility
从内部 LLM 回复中提取并修复 JSON 对象。

## Coupled files
摘录未显示本地 import；纯字符串实现。

## Contract
导出 `digObjectDetailed`、`digObject` 及 `JsonRepair` 类型。

## Invariants
修复顺序为去围栏、平衡扫描、单引号、尾逗号、截断闭合；每次修复记录在 `repairs`。