## Responsibility
QQ 远程任务配置的归一化、校验与启动门控；维护 secret 键名。

## Coupled files
src/qq/settings-host.ts 是读设置入口；src/qq/qqbot/ws-transport.ts 与 src/qq/qqbot/adapter.ts 承载官方网关。

## Contract
导出 normalizeQqConfig、validateQqConfig、isWorkspaceCompatible、checkQqStartupGate、QQ_SECRET_KEYS 与 QqConfig 等类型。

## Invariants
脏值收敛到默认值或范围并记 warnings；校验只报问题；secret 只出现键名；QQ 走官方机器人网关。