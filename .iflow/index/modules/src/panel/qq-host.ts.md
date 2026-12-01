# 模块 src/panel/qq-host.ts

- 路径: src/panel/qq-host.ts
- 符号数: 10

## Responsibility

- 由源文件 `src/panel/qq-host.ts` 静态提取生成；语义摘要待 LLM 补全。

## Coupled files

- ../../shared/messages.js (src/panel/qq-host.ts:30)
- ../../shared/qq-access.js (src/panel/qq-host.ts:77)
- ../../shared/qq-lease.js (src/panel/qq-host.ts:82)
- ../../shared/session-state.js (src/panel/qq-host.ts:85)
- ../../shared/super-agent.js (src/panel/qq-host.ts:33)
- ../acp/client.js (src/panel/qq-host.ts:24)
- ../acp/jsonrpc.js (src/panel/qq-host.ts:23)
- ../acp/protocol.js (src/panel/qq-host.ts:32)
- ../qq/adapter/types.js (src/panel/qq-host.ts:84)
- ../qq/config.js (src/panel/qq-host.ts:64)
- ../qq/lease-host.js (src/panel/qq-host.ts:83)
- ../qq/panel-host.js (src/panel/qq-host.ts:50)
- ../qq/pending-users.js (src/panel/qq-host.ts:76)
- ../qq/service.js (src/panel/qq-host.ts:42)
- ../qq/settings-host.js (src/panel/qq-host.ts:57)
- ../qq/store.js (src/panel/qq-host.ts:43)
- ../qq/translate.js (src/panel/qq-host.ts:105)
- ../qq/wiring.js (src/panel/qq-host.ts:69)
- ./qqbot-host.js (src/panel/qq-host.ts:104)
- ./store.js (src/panel/qq-host.ts:34)
- ./super-agent.js (src/panel/qq-host.ts:35)
- node:path (src/panel/qq-host.ts:22)
- vscode (src/panel/qq-host.ts:21)

## Contract

### 关键导出

- QQ_TASK_PROJECTION_LIMIT | const | export const QQ_TASK_PROJECTION_LIMIT = 100;
- QqAnswerDeliverySource | type | export type QqAnswerDeliverySource = "final-report" | "rescue" | "intermediate";
- QqHost | class | export class QqHost {
- QqHostCallbacks | interface | export interface QqHostCallbacks {
- QqRuntime | interface | export interface QqRuntime {
- SuperMergeDispatchResult | type | export type SuperMergeDispatchResult =
- capQqTaskProjection | function | export function capQqTaskProjection(
- clipQqTakeoverReport | function | export function clipQqTakeoverReport(text: string): string {
- isQqHealthHealthy | function | export function isQqHealthHealthy(health: {
- sanitizeQqReportFallback | function | export function sanitizeQqReportFallback(raw: string | undefined): string {

### 显著依赖

- ../../shared/messages.js | src/panel/qq-host.ts:30
- ../../shared/qq-access.js | src/panel/qq-host.ts:77
- ../../shared/qq-lease.js | src/panel/qq-host.ts:82
- ../../shared/session-state.js | src/panel/qq-host.ts:85
- ../../shared/super-agent.js | src/panel/qq-host.ts:33
- ../acp/client.js | src/panel/qq-host.ts:24
- ../acp/jsonrpc.js | src/panel/qq-host.ts:23
- ../acp/protocol.js | src/panel/qq-host.ts:32
- ../qq/adapter/types.js | src/panel/qq-host.ts:84
- ../qq/config.js | src/panel/qq-host.ts:64
- ../qq/lease-host.js | src/panel/qq-host.ts:83
- ../qq/panel-host.js | src/panel/qq-host.ts:50
- ../qq/pending-users.js | src/panel/qq-host.ts:76
- ../qq/service.js | src/panel/qq-host.ts:42
- ../qq/settings-host.js | src/panel/qq-host.ts:57
- ../qq/store.js | src/panel/qq-host.ts:43
- ../qq/translate.js | src/panel/qq-host.ts:105
- ../qq/wiring.js | src/panel/qq-host.ts:69
- ./qqbot-host.js | src/panel/qq-host.ts:104
- ./store.js | src/panel/qq-host.ts:34
- ./super-agent.js | src/panel/qq-host.ts:35
- node:path | src/panel/qq-host.ts:22
- vscode | src/panel/qq-host.ts:21

## Invariants

- 静态骨架仅含可验证事实；细节见符号与依赖索引。
- `src/panel/qq-host.ts` 的模块 ID 由仓库相对路径确定，行号不参与。

@.iflow/index/symbols.md
@.iflow/index/deps.md
