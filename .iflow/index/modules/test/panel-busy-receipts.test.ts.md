## Responsibility
验证 host 侧异步操作进行态与失败回执：initializing 锁原因、消息路由统一 catch、设置/模型/审批写入失败提示。

## Coupled files
`src/panel/panel.ts`, `src/acp/models-query.ts`

## Contract
通过 `deleteUserMessage` 的忙碌门控断言 toast 回执；使用 `acpSessionFilePath` 预置 CLI 历史。

## Invariants
锁必须带原因；删除消息失败仍保留 transcript。
