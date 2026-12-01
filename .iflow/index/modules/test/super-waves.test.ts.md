## Responsibility
钉住 super-agent 与 messages 共享层纯逻辑契约：波次、诊断事件、看板投影、归档往返。

## Coupled files
super-agent、super-tool-call、messages 共享模块与 vitest。

## Contract
覆盖三种模式、块级/条级校验分层、诊断追加/截断/终态粘性、归档指纹。

## Invariants
新增字段不得静默忽略；块级错误整块拒绝；条级错误只丢该条；终态保持粘性。