## Responsibility
回归 Super Agent 残留清理：子会话终态回收附件、按 mtime 清扫隔离目录、删除主会话归档及新建会话残留确认。

## Coupled files
`src/panel/panel.js`、`src/panel/super-agent.js`、`src/panel/worktree.js`、`shared/super-agent.js`、`test/vscode-stub.js`。

## Contract
使用真实 git 与临时仓库，覆盖 `forgetMainSession`、`purgeAllResidue`、`sweepStaleWorktrees` 及面板二次确认/取消。

## Invariants
活跃附件与 worktree 保留；过期附件、归档子会话附件/worktree、未合并 worktree 与分支在全量清空时删除。