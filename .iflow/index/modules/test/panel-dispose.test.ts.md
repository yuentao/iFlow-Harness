## Responsibility
验证 ChatPanel.dispose 取消未完成的连接握手并释放 AcpClient；覆盖删除用户消息与重载失败。

## Coupled files
`src/panel/panel.ts`、`src/acp/client.ts`、`src/acp/models-query.ts`、`test/vscode-stub.ts`

## Contract
用 hang_initialize mock agent 让 initialize 不返回，断言 dispose 先终止进程再结算；检查删除消息后的 transcript 持久化。

## Invariants
beforeEach 将 nodePath 设为当前 node 以跳过 spawn prelude；DisposedError 参与拒绝断言；afterEach 清理临时目录。