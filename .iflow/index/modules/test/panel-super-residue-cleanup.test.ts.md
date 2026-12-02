## Responsibility
Super Agent 残留清理回归：终态回收附件副本、按 mtime 清扫 attachments 与 dirs、删主会话时清归档、跨历史残留二次确认与全量清空。

## Coupled files
`src/panel/super-agent.js`（SuperAgentManager、SUPER_ATTACHMENT_MAX_AGE_MS）、`src/panel/worktree.js`（superIsolationDir、comparisonPathKey）、`src/panel/panel.js`、`test/vscode-stub.js`。

## Contract
文件级 `vi.setConfig` 将 testTimeout 与 hookTimeout 放宽到 60000。使用真实 git 建仓、worktree 与 junction/realpath 混合路径。

## Invariants
活跃（未过期）目录保留不清。确认后才全量清空，含未合并 worktree 目录与 `iflow/super/*` 分支。