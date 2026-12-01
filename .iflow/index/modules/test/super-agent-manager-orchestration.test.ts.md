## Responsibility
覆盖 SuperAgentManager 编排、权限回调、计划退出与用户问答。覆盖取消、队列与 dispose。

## Coupled files

## Contract
验证 onRequestPermission 与 onExitPlanMode 回调。验证 onUserQuestions 与 respond。验证 cancel 与并发队列。

## Invariants
cancel 对未知 id 返回失败。respond 只接受待答会话。dispose 清理临时 worktree。