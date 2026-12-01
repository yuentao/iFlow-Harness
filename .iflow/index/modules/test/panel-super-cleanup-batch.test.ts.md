## Responsibility
覆盖批量清理 cleanupBatch 的宿主侧回执：串行清理、整批一条汇总 toast、单个 cleanup 回执不变。

## Coupled files
ChatPanel、PanelServices、CleanupResult、vscode-stub、cleanup/cleanupBatch 消息。

## Contract
cleanupBatch 串行执行；按聚合结果措辞（全部成功/部分失败/分支保留）；失败不谎报成功。

## Invariants
单个 cleanup 回执保持原样；整批只发一条汇总 toast；串行避免 worktree/git 抢锁。