# 模块 src/qq/store.ts

- 路径: src/qq/store.ts
- 符号数: 10

## Responsibility

- 由源文件 `src/qq/store.ts` 静态提取生成；语义摘要待 LLM 补全。

## Coupled files

- ../../shared/qq-task.js (src/qq/store.ts:26)
- ./wiring.js (src/qq/store.ts:27)
- node:crypto (src/qq/store.ts:23)
- node:fs/promises (src/qq/store.ts:24)
- node:path (src/qq/store.ts:25)

## Contract

### 关键导出

- DEFAULT_TERMINAL_STATUSES | const | export const DEFAULT_TERMINAL_STATUSES: readonly string[] = [
- QqBindings | interface | export interface QqBindings {
- QqPruneResult | interface | export interface QqPruneResult {
- QqRebuildIndexResult | interface | export interface QqRebuildIndexResult {
- QqTaskEvent | interface | export interface QqTaskEvent {
- QqTaskIndexEntry | interface | export interface QqTaskIndexEntry {
- QqTaskListOptions | interface | export interface QqTaskListOptions {
- QqTaskRecord | interface | export interface QqTaskRecord {
- QqTaskStore | class | export class QqTaskStore {
- qqTaskFileName | function | export function qqTaskFileName(taskId: string): string {

### 显著依赖

- ../../shared/qq-task.js | src/qq/store.ts:26
- ./wiring.js | src/qq/store.ts:27
- node:crypto | src/qq/store.ts:23
- node:fs/promises | src/qq/store.ts:24
- node:path | src/qq/store.ts:25

## Invariants

- 静态骨架仅含可验证事实；细节见符号与依赖索引。
- `src/qq/store.ts` 的模块 ID 由仓库相对路径确定，行号不参与。

@.iflow/index/symbols.md
@.iflow/index/deps.md
