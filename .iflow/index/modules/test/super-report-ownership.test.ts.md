## Responsibility
验证子会话汇报归属、等待提示统计、用户回合优先级和委派扫描缓冲有界。

## Coupled files
src/panel/panel.js, test/vscode-stub.js, shared/super-agent.js, shared/messages.js

## Contract
汇报只投递到所属主会话；等待提示与 pendingCount 仅统计当前主会话。

## Invariants
汇报不跨会话串台；汇报回合排在用户回合之后；缓冲裁剪不切半截载荷。