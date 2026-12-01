## Responsibility
测试 QqHost 多窗口租约冲突、接管/等待动作与 globalState 写入。

## Coupled files
src/panel/qq-host.js、src/panel/panel.js、shared/messages.js、shared/qq-lease.js。

## Contract
两个假窗口共享 Memento；冲突 toast 提供接管/等待；接管调用 takeoverQqLease。

## Invariants
不写 iflow.qq.enabled；TTL/lease key 来自 shared/qq-lease；使用 vscode.showWarningMessage stub。