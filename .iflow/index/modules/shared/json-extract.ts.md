## Responsibility
内部 LLM 回复的 JSON 信封提取与常见畸形修复，供所有解析器共用。

## Coupled files
（无已确认引用方）

## Contract
导出 `digObject(raw)` 返回对象或 `null`；`digObjectDetailed(raw)` 返回 `{ ok, value, repairs }` 或 `{ ok:false, reason, body, repairs }`。

## Invariants
纯字符串实现，无运行时依赖，可在 host 与 webview 使用。
修复顺序固定：去围栏 → 平衡花括号裁剪散文 → 单引号归一 → 去尾逗号 → 截断闭合。
