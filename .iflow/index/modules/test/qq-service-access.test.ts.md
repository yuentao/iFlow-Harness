## Responsibility
测试 QqService 入站准入：白名单、群聊 @ 校验、enabled 开关、幂等、限流与待审核用户授权模型。

## Coupled files
`test/qq-service.fixtures.ts`

## Contract
依赖 `makeService`、`inbound`、`waitFor`、`LONG_OPENID` 夹具；断言 `delivered`、`dispatches`、`notes` 与 `listTasks` 状态。

## Invariants
白名单外不回包只记本地通知。群聊未列 allowedGroups 或未 @ 机器人静默拒绝。enabled=false 私聊非命令文本静默忽略。
