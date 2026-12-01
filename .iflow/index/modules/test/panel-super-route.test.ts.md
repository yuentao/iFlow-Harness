## Responsibility
固定 panel.ts 中新增 Super Agent 消息到宿主方法的路由转发。

## Coupled files
`src/panel/panel.js`、`shared/messages.js`、`src/panel/super-agent.js`。

## Contract
用桩宿主调用 `handleWebviewMessage`，验证 `retrySuperWave`、`retrySuperFailed`、`listSuperResidue`、残留处理/批量丢弃的转发与参数。

## Invariants
消息进入 WebviewToHost switch；不落到版本不匹配 tripwire；每个 case 转发到正确宿主方法且参数不丢失。