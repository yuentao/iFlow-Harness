## Responsibility
回归测试 Super Agent 残留清理与跨会话附件/worktree 归档。
## Coupled files
src/panel/panel.js、src/panel/super-agent.js、src/panel/worktree.js、shared/super-agent.js、test/vscode-stub.js。
## Contract
覆盖子会话终态回收附件、按 mtime 清扫 attachments/dirs、删主会话归档子会话、残留二次确认与全量清空。
## Invariants
使用真实 git 与文件系统；活跃目录保留，未合并 worktree 仅在确认清空时删除。