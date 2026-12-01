## Responsibility
QQ 宿主桥：管理 QQBot 生命周期、配置校验、任务投影裁剪与最终报告兜底。
## Coupled files
由 src/panel/panel.ts 使用；无其他已确认仓库耦合。
## Contract
导出 QqHost、QqRuntime、QqHostCallbacks、QQ_TASK_PROJECTION_LIMIT 及健康/裁剪/报告辅助函数。
## Invariants
任务投影上限为 QQ_TASK_PROJECTION_LIMIT；健康检查识别失败标记；报告兜底裁剪到上限。