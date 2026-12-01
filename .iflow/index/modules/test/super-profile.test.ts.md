## Responsibility
验证超流体 Profile 端点与模型解析优先级链。覆盖任务级、超流体、主、内核指针与活动凭据兜底。
## Coupled files
依赖 shared/super-agent.js、shared/super-profile.js 与 shared/super-profile.ts。
## Contract
resolveSuperEndpoint 按任务级 profileId、超流体指针、主、内核、活动凭据顺序解析。
## Invariants
任务级 profileId 优先于超流体指针。缺失或空值按链回退。序列化往返保留会话。