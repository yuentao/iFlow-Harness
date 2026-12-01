# 模块 src/qq/wiring.ts

- 路径: src/qq/wiring.ts
- 符号数: 9

## Responsibility

- 由源文件 `src/qq/wiring.ts` 静态提取生成；语义摘要待 LLM 补全。

## Coupled files

- ../../shared/super-status.js (src/qq/wiring.ts:21)
- ./config.js (src/qq/wiring.ts:20)

## Contract

### 关键导出

- QQ_CONNECTION_FIELDS | const | export const QQ_CONNECTION_FIELDS = [
- QQ_SETTLE_POLL_MS | const | export const QQ_SETTLE_POLL_MS = 1_500;
- QqWorkspaceChangeAction | type | export type QqWorkspaceChangeAction = "noop" | "start" | "restart";
- isSuperCancelStatus | function | export function isSuperCancelStatus(status: string | null | undefined): boolean {
- isSuperFailureStatus | function | export function isSuperFailureStatus(status: string | null | undefined): boolean {
- isSuperMergedStatus | function | export function isSuperMergedStatus(status: string | null | undefined): boolean {
- planQqWorkspaceChange | function | export function planQqWorkspaceChange(input: {
- qqWorkspaceRootsChanged | function | export function qqWorkspaceRootsChanged(
- shouldRestartOnPatch | function | export function shouldRestartOnPatch(

### 显著依赖

- ../../shared/super-status.js | src/qq/wiring.ts:21
- ./config.js | src/qq/wiring.ts:20

## Invariants

- 静态骨架仅含可验证事实；细节见符号与依赖索引。
- `src/qq/wiring.ts` 的模块 ID 由仓库相对路径确定，行号不参与。

@.iflow/index/symbols.md
@.iflow/index/deps.md
