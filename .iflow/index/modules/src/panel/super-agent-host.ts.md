# 模块 src/panel/super-agent-host.ts

- 路径: src/panel/super-agent-host.ts
- 符号数: 5

## Responsibility

- 由源文件 `src/panel/super-agent-host.ts` 静态提取生成；语义摘要待 LLM 补全。

## Coupled files

- ../../shared/context-window.js (src/panel/super-agent-host.ts:66)
- ../../shared/messages.js (src/panel/super-agent-host.ts:77)
- ../../shared/notifications.js (src/panel/super-agent-host.ts:88)
- ../../shared/panel-constants.js (src/panel/super-agent-host.ts:81)
- ../../shared/path-key.js (src/panel/super-agent-host.ts:67)
- ../../shared/super-agent.js (src/panel/super-agent-host.ts:125)
- ../../shared/super-profile.js (src/panel/super-agent-host.ts:61)
- ../../shared/super-tool-call.js (src/panel/super-agent-host.ts:131)
- ../../shared/super-tool-policy.js (src/panel/super-agent-host.ts:65)
- ../../shared/super-workspace.js (src/panel/super-agent-host.ts:72)
- ../../shared/swallow.js (src/panel/super-agent-host.ts:82)
- ../acp/api-profiles.js (src/panel/super-agent-host.ts:43)
- ../acp/auth.js (src/panel/super-agent-host.ts:42)
- ../acp/cli-locator.js (src/panel/super-agent-host.ts:40)
- ../acp/cli-tokens-limit.js (src/panel/super-agent-host.ts:55)
- ../acp/client.js (src/panel/super-agent-host.ts:38)
- ../acp/jsonrpc.js (src/panel/super-agent-host.ts:39)
- ../acp/mcp-broker.js (src/panel/super-agent-host.ts:41)
- ../acp/models-query.js (src/panel/super-agent-host.ts:49)
- ../acp/protocol.js (src/panel/super-agent-host.ts:87)
- ../memory/files.js (src/panel/super-agent-host.ts:140)
- ./attachments.js (src/panel/super-agent-host.ts:141)
- ./qq-host.js (src/panel/super-agent-host.ts:138)
- ./store.js (src/panel/super-agent-host.ts:137)
- ./super-agent.js (src/panel/super-agent-host.ts:94)
- ./super-store.js (src/panel/super-agent-host.ts:136)
- node:crypto (src/panel/super-agent-host.ts:34)
- node:fs (src/panel/super-agent-host.ts:35)
- node:fs/promises (src/panel/super-agent-host.ts:36)
- node:os (src/panel/super-agent-host.ts:37)
- node:path (src/panel/super-agent-host.ts:33)
- vscode (src/panel/super-agent-host.ts:32)

## Contract

### 关键导出

- SuperAgentHost | class | export class SuperAgentHost {
- SuperAgentHostCallbacks | interface | export interface SuperAgentHostCallbacks {
- SuperDispatchResult | interface | export interface SuperDispatchResult {
- SuperMergeDispatchResult | type | export type SuperMergeDispatchResult =
- dispatchOutcome | function | export function dispatchOutcome(result: SuperDispatchResult): "dispatched" | "failed" {

### 显著依赖

- ../../shared/context-window.js | src/panel/super-agent-host.ts:66
- ../../shared/messages.js | src/panel/super-agent-host.ts:77
- ../../shared/notifications.js | src/panel/super-agent-host.ts:88
- ../../shared/panel-constants.js | src/panel/super-agent-host.ts:81
- ../../shared/path-key.js | src/panel/super-agent-host.ts:67
- ../../shared/super-agent.js | src/panel/super-agent-host.ts:125
- ../../shared/super-profile.js | src/panel/super-agent-host.ts:61
- ../../shared/super-tool-call.js | src/panel/super-agent-host.ts:131
- ../../shared/super-tool-policy.js | src/panel/super-agent-host.ts:65
- ../../shared/super-workspace.js | src/panel/super-agent-host.ts:72
- ../../shared/swallow.js | src/panel/super-agent-host.ts:82
- ../acp/api-profiles.js | src/panel/super-agent-host.ts:43
- ../acp/auth.js | src/panel/super-agent-host.ts:42
- ../acp/cli-locator.js | src/panel/super-agent-host.ts:40
- ../acp/cli-tokens-limit.js | src/panel/super-agent-host.ts:55
- ../acp/client.js | src/panel/super-agent-host.ts:38
- ../acp/jsonrpc.js | src/panel/super-agent-host.ts:39
- ../acp/mcp-broker.js | src/panel/super-agent-host.ts:41
- ../acp/models-query.js | src/panel/super-agent-host.ts:49
- ../acp/protocol.js | src/panel/super-agent-host.ts:87
- ../memory/files.js | src/panel/super-agent-host.ts:140
- ./attachments.js | src/panel/super-agent-host.ts:141
- ./qq-host.js | src/panel/super-agent-host.ts:138
- ./store.js | src/panel/super-agent-host.ts:137
- ./super-agent.js | src/panel/super-agent-host.ts:94
- ./super-store.js | src/panel/super-agent-host.ts:136
- node:crypto | src/panel/super-agent-host.ts:34
- node:fs | src/panel/super-agent-host.ts:35
- node:fs/promises | src/panel/super-agent-host.ts:36
- node:os | src/panel/super-agent-host.ts:37
- node:path | src/panel/super-agent-host.ts:33
- vscode | src/panel/super-agent-host.ts:32

## Invariants

- 静态骨架仅含可验证事实；细节见符号与依赖索引。
- `src/panel/super-agent-host.ts` 的模块 ID 由仓库相对路径确定，行号不参与。

@.iflow/index/symbols.md
@.iflow/index/deps.md
