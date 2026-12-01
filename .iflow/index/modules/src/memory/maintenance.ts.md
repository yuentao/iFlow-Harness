## Responsibility
执行记忆整理流程：按作用域预算读取托管区块、协调 L1/L2 语义合并并生成文件级整理报告。

## Coupled files
被 src/memory/maintenance-scheduler.ts 导入并调用。

## Contract
导出 runMaintenance、MaintenanceDeps、MaintenanceReport、MaintenanceConflictError 与默认预算常量。

## Invariants
仅处理 "## iFlow Added Memories" 区块；L2 合并需避开 L1 已占用行；冲突抛出 MaintenanceConflictError。