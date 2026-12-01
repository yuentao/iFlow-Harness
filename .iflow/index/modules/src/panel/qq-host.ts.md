## Responsibility
QQBot 宿主集成与生命周期管理模块，负责配置校验、租约控制、健康检查与任务投影截断。

## Coupled files
导入 `vscode`；其余内部依赖因摘要截断未在输入中完整展示。

## Contract
导出 `QqHost`、`QqHostCallbacks`、`QqRuntime`、`QQ_TASK_PROJECTION_LIMIT` 及健康、报告与投影辅助函数。

## Invariants
`QQ_TASK_PROJECTION_LIMIT` 为 100；启用前校验配置与扫码凭据并受租约门控。