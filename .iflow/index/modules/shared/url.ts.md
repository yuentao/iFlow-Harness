## Responsibility
提供无 Node/VSCode 依赖的 URL 规范化纯函数。
## Coupled files
未提供仓库内导入依赖。
## Contract
导出 `normalizeBaseUrl`、`ensureHttpScheme`、`withPathSuffix`。
## Invariants
`normalizeBaseUrl` 去空白与尾斜杠；`ensureHttpScheme` 仅补 https；`withPathSuffix` 幂等。