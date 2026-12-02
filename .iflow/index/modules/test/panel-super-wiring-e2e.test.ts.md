## Responsibility
覆盖失败链路接线端到端：内核退出与准备抛错的诊断、重试上限、残留汇报判定、分层超时与手动判卡。

## Coupled files
`src/panel/super-agent.js`；该文件其余导入被大纲截断，未确认，故不列出。

## Contract
FakeClient 变体驱动 `spawn`、`activitySnapshot`、`judgeStuck`、`handleSuperResidueAction` 与批量丢弃。

## Invariants
同一残留 key 重复丢弃幂等；缺失路径返回失败而非抛错；子会话设置透传到 `newSession`。