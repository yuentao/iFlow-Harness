## Responsibility
共享 Base-URL 规范化、https 补全与幂等路径后缀拼接。
## Coupled files
无仓库内依赖；纯字符串，无 Node/VSCode 导入。
## Contract
导出 normalizeBaseUrl、ensureHttpScheme、withPathSuffix。
## Invariants
normalizeBaseUrl 去空白并去尾斜杠；ensureHttpScheme 不用于 preset 匹配。