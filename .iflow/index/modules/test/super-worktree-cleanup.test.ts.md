## Responsibility
测试 Super Agent 隔离释放与残留 worktree 清扫。

## Coupled files

## Contract
覆盖无提交仍释放、释放失败重试、脏目录保留、残留清扫规则。

## Invariants
脏 worktree 不删除；未成功不标 `released`；孤儿与未并入分支保留。