## Responsibility
宿主侧测试：子会话合并请求自动发起、排队派发、git --no-ff 合并。

## Coupled files
导入 ../src/panel/panel.js、../src/panel/super-agent.js、../src/panel/worktree.js、./vscode-stub.js。

## Contract
覆盖 mergeBranch、previewMerge、describeKeptLocalChanges、SuperAgentManager、合并子会话排队。

## Invariants
断言预览无变更 git、合并子会话串行派发、--no-ff 合并、失败重排到队尾。