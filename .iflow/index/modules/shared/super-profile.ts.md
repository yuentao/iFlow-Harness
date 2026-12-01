## Responsibility
解析超流体独立 API 端点与模型；纯逻辑，无 VSCode/IO 依赖。

## Coupled files
宿主设置写入见 src/panel/settings-write-service.ts。

## Contract
导出 resolveSuperEndpoint、resolveSuperModel、resolveSuperApiSpec 及 SuperApiProfile 等类型。

## Invariants
不新增 SecretStorage key，不写盘；端点按任务 profileId、iflow.superAgentProfile、iflow.workspaceActiveProfile、活动凭据顺序解析。