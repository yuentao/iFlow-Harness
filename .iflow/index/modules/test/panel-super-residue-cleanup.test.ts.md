## Responsibility
Super Agent 残留清理回归：子会话终态回收附件、按 mtime 清扫目录、删主会话连带清理、跨历史残留二次确认。

## Coupled files
`src/panel/super-agent.js`, `src/panel/worktree.js`, `src/panel/panel.js`, `test/vscode-stub.js`

## Contract
跑真实 git 建仓与 worktree；文件级放宽超时 60000ms。

## Invariants
确认=全量清空含未合并 worktree 与分支；取消=只新建不清空；活跃残留保留。