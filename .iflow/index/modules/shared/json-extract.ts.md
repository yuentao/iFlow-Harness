## Responsibility
从模型原始文本响应中提取并修复最外层 JSON 对象。

## Coupled files
无运行时依赖，可在宿主与 webview 共用。

## Contract
导出 JsonRepair、DigObjectResult、digObjectDetailed 与 digObject。

## Invariants
按去围栏、括号平衡扫描、单引号转双引号、去尾逗号、闭合截断顺序修复并短路返回。