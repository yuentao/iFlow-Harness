## Responsibility
验证超流体提交契约在 `system-prompt`、`super-agent-task`、子会话提示与 `buildTaskPrompt` 中逐字对齐。

## Coupled files
读取 `prompts` 下相关提示文件与 `src/panel/super-agent`；导入 `prompts/index` 与 `vitest`。

## Contract
覆盖 `loadPrompt`、worktree/repo/directory 任务书、提交短句与子会话提示裁剪。

## Invariants
关键短句逐字存在；子会话提示移除主会话编排段但保留动态 token。