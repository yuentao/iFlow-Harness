# shared/qq-lease.ts

## Responsibility
QQ 机器人跨窗口单活租约纯逻辑：定义租约判定、过期与 PID 探活、续约及所有者选择控制器。

## Coupled files
src/qq/lease-host.ts（将 vscode.Memento 适配为 QqLeaseStore 载体）。

## Contract
导出 createQqLeaseController、shouldTakeLease、canRenew、chooseOwner、isLeaseExpired、QQ_LEASE_TTL_MS 及 QqLeaseStore。

## Invariants
零 VSCode 依赖；写入租约后须回读自校验 owner，release 仅删除自身持有的租约；TTL 为 15_000ms。