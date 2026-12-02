## Responsibility
钉住共享层（`shared/super-agent.ts` + `shared/messages.ts`）纯逻辑契约：波次计算、校验错误分层、诊断事件追加/截断/终态粘性、看板投影裁剪与归档往返。

## Coupled files
`shared/super-agent.ts`, `shared/super-tool-call.ts`, `shared/messages.ts`

## Contract
导入 `planSuperWaves`、`applySuperDiagnostic`、`applySuperFailure`、`toPersistedSuperSession`、`fromPersistedSuperSession`、`toSuperBoardSession`、`superArchiveFingerprint` 等及超时常量。

## Invariants
块级错误整块拒绝，条级错误只丢这一条。诊断事件有数量上限与截断。失败/完成终态保持粘性。