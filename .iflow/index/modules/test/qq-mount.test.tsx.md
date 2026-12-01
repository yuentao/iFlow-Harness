## Responsibility
挂载 QQ 机器人设置页签，验证快照消费与设置改动消息。

## Coupled files

## Contract
消费 `qqSettings` 快照、显示连接状态与待审核用户；普通改动走 `qqSettingsPatch`，凭据只由扫码写入。

## Invariants