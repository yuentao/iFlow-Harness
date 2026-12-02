# shared/super-profile.ts

## Responsibility
超流体子会话独立 API 端点与模型解析的纯逻辑，零 VSCode、零 IO 依赖。

## Coupled files
无运行时 import。调用方提供 Profile 库、指针名、活动凭据、内核默认端点与 live 模型列表。

## Contract
导出 resolveSuperEndpoint、resolveSuperModel、resolveSuperApiSpec 与对应 Profile/Endpoint/Model/ApiSpec 类型。

## Invariants
端点回退顺序：任务级 profileId → iflow.superAgentProfile → iflow.workspaceActiveProfile → 活动凭据 → 内核 profile / 默认端点。不新增 SecretStorage key，不写盘。
