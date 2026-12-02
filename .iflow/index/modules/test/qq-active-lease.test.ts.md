# test/qq-active-lease.test.ts

## Responsibility
以双窗口共享 Memento 夹具测试 QQ 租约获取、接管与等待流程。

## Coupled files
`src/panel/panel.js`
`src/panel/qq-host.js`
`shared/messages.ts`
`shared/qq-lease.ts`

## Contract
伪造 `vscode` 与 `Memento`，安装假 `start`，断言 toast 动作与 `takeoverQqLease`。

## Invariants
冲突时提示未启动且不写 `iflow.qq.enabled`。接管与等待走 `QQ_LEASE_TAKEOVER_ACTION` 与 `QQ_LEASE_WAIT_ACTION`。
