## Responsibility
解析超流体子会话的 API 端点与模型：从 Profile 库按名取 baseUrl/apiKey/modelName，纯逻辑零 IO。

## Coupled files
`shared/super-agent.ts`
`src/panel/settings-write-service.ts`

## Contract
导出 `SuperApiProfile`、`SuperEndpointSource`、`SuperEndpointInput`、`SuperEndpoint`、`resolveSuperEndpoint`、`SuperModelSource`、`SuperModelInput`、`SuperModelResolution`、`resolveSuperModel`、`SuperApiSpec`、`SuperApiSpecInput`、`resolveSuperApiSpec`。

## Invariants
不新增 SecretStorage key，不写盘。端点解析链：任务级 profileId → `iflow.superAgentProfile` → `iflow.workspaceActiveProfile` → 活动凭据。