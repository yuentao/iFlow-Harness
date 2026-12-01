## Responsibility
端到端接线回归：失败归一（内核退出/抛错）、重试上限与并发重试、SuperAgentHost 汇报缓冲与残留项丢弃、两档看门狗、活动快照与手动判定卡死。

## Coupled files
- src/panel/super-agent.ts
- shared/super-agent.ts

## Contract
FailureFakeClient、TierFakeClient、SettingsProbeClient 三种假客户端；settle 与 pollUntil 轮询断言投影状态与诊断。

## Invariants
残留项丢弃幂等；重试不超过 maxAttempts；子会话设置原样透传。
