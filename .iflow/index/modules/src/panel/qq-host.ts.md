## Responsibility
QQ 桥接宿主侧：启动/停止、租约、健康重启、任务投影上限与最终报告兜底。

## Coupled files
依赖 `panel.ts` 注入的 `QqHostPorts` 与 `QqSettingsIo`；配置与任务存储来自 QQ 相关模块。

## Contract
导出 `QqHost`、`QQ_TASK_PROJECTION_LIMIT`、`isQqHealthHealthy`、`capQqTaskProjection`、`sanitizeQqReportFallback`、`clipQqTakeoverReport`、`QqHostCallbacks`、`QqRuntime`、`SuperMergeDispatchResult`。

## Invariants
任务投影上限 100；设置同步/重启有去抖；健康重启次数受限。用户未扫码绑定时拒绝启动。