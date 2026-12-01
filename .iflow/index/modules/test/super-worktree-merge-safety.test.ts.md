## Responsibility
覆盖 worktree 合并安全：中间态检测、merge/preview、外部链接写穿透与 exclude 更新。

## Coupled files
worktree 模块、node:fs、node:child_process、vitest；跑真实 git。

## Contract
验证 detectInProgress、mergeBranch、previewMerge、probeGitRepo、createWorktree、ensureSuperIsolationIgnored。

## Invariants
合并前检测 REVERT_HEAD 等中间态；外部链接不写穿；super 隔离路径写入 git exclude。