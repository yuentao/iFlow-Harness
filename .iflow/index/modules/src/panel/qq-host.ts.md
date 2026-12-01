## Responsibility
QQ 宿主集成。负责 QQ 运行时、健康检查、任务投影、报告回退、租约与设置生命周期。

## Coupled files
- src/panel/panel.ts

## Contract
导出 QqHost、QqRuntime、QqHostCallbacks、QQ_TASK_PROJECTION_LIMIT、健康/任务/报告辅助函数、SuperMergeDispatchResult。

## Invariants
任务投影上限 100。健康重启限制 1 次。最终救援硬超时 600000 ms。