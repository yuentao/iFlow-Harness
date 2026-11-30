# 模块 src/qq/panel-host.ts

- 路径: src/qq/panel-host.ts
- 符号数: 11

## Responsibility

- 由源文件 `src/qq/panel-host.ts` 静态提取生成；语义摘要待 LLM 补全。

## Coupled files

- ../../shared/qq-task.js (src/qq/panel-host.ts:20)
- ../panel/super-agent.js (src/qq/panel-host.ts:32)
- ./pending-users.js (src/qq/panel-host.ts:26)
- ./service.js (src/qq/panel-host.ts:43)
- ./translate.js (src/qq/panel-host.ts:27)
- ./wiring.js (src/qq/panel-host.ts:25)

## Contract

### 关键导出

- QQ_DEFAULT_SETTLE_TIMEOUT_MS | const | export const QQ_DEFAULT_SETTLE_TIMEOUT_MS = 2 * 60 * 60_000;
- QQ_MISSING_SUMMARY_TEXT | const | export const QQ_MISSING_SUMMARY_TEXT = "（超流体未返回摘要）";
- QqHostOptions | interface | export interface QqHostOptions {
- QqHostPorts | interface | export interface QqHostPorts {
- QqHostSpawnOptions | interface | export interface QqHostSpawnOptions {
- QqHostSpawnSpec | interface | export interface QqHostSpawnSpec {
- QqHostSuperSnapshot | interface | export interface QqHostSuperSnapshot {
- QqHostTaskOutcome | interface | export interface QqHostTaskOutcome extends QqServiceTaskOutcome {
- QqSettleTimeoutError | class | export class QqSettleTimeoutError extends Error {
- createQqServiceHost | function | export function createQqServiceHost(
- stopReasonForSuperStatus | function | export function stopReasonForSuperStatus(

### 显著依赖

- ../../shared/qq-task.js | src/qq/panel-host.ts:20
- ../panel/super-agent.js | src/qq/panel-host.ts:32
- ./pending-users.js | src/qq/panel-host.ts:26
- ./service.js | src/qq/panel-host.ts:43
- ./translate.js | src/qq/panel-host.ts:27
- ./wiring.js | src/qq/panel-host.ts:25

## Invariants

- 静态骨架仅含可验证事实；细节见符号与依赖索引。
- `src/qq/panel-host.ts` 的模块 ID 由仓库相对路径确定，行号不参与。

@.iflow/index/symbols.md
@.iflow/index/deps.md
