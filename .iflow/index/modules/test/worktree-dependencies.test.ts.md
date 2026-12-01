## Responsibility
用真实 git 仓库测试 worktree 依赖预置、幂等复制与清理行为。

## Coupled files
导入 src/panel/worktree.js；使用 node:child_process、node:fs、node:os、node:path。

## Contract
覆盖 createWorktree、presetWorktreeDependencies、probeGitRepo、removeWorktree、superBranchName；文件级超时 60s。

## Invariants
node_modules 复制保留 stat 信息；重复预置幂等；移除 worktree 后清理 junction 目标。