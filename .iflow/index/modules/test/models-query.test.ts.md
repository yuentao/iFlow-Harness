## Responsibility
验证 CLI 模型查询与设置文件原子更新、迁移、思考规则合并。

## Coupled files
无直接耦合文件；使用临时目录与子进程验证并发。

## Contract
覆盖 updateCliSettings、renameWithRetrySync、applyThinkingRules、migrateKernelApiProfiles 等。

## Invariants
更新在重试预算内完成；并发读写不产生坏 JSON；临时文件被清理。