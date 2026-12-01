## Responsibility
真实 git 测试 worktree 根解析、创建/列出/移除、合并与提交。

## Coupled files
摘录截断，未确认导入文件。

## Contract
覆盖 probeGitRepo、createWorktree、listWorktrees、removeWorktree、mergeBranch、previewMerge、commitWorktree。

## Invariants
使用临时 worktree 根与目标路径；覆盖隔离目录、脏工作树、冲突合并与提交计数。