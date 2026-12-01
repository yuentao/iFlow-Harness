# 模块 src/memory/maintenance.ts

- 路径: src/memory/maintenance.ts
- 符号数: 15

## Responsibility

- 由源文件 `src/memory/maintenance.ts` 静态提取生成；语义摘要待 LLM 补全。

## Coupled files

- ../../shared/memory-curate.js (src/memory/maintenance.ts:11)
- ../../shared/messages.js (src/memory/maintenance.ts:3)
- ./backup.js (src/memory/maintenance.ts:17)
- ./curate-llm.js (src/memory/maintenance.ts:16)
- ./maintenance-meta.js (src/memory/maintenance.ts:26)
- node:fs/promises (src/memory/maintenance.ts:1)
- node:path (src/memory/maintenance.ts:2)

## Contract

### 关键导出

- DEFAULT_GLOBAL_BUDGET_TOKENS | const | export const DEFAULT_GLOBAL_BUDGET_TOKENS = 4_000;
- DEFAULT_PROJECT_BUDGET_TOKENS | const | export const DEFAULT_PROJECT_BUDGET_TOKENS = 2_500;
- MAINTENANCE_EVENTS_FILE | const | export const MAINTENANCE_EVENTS_FILE = "events.ndjson";
- MaintenanceBudgets | interface | export interface MaintenanceBudgets {
- MaintenanceConflictError | class | export class MaintenanceConflictError extends Error {
- MaintenanceDeps | interface | export interface MaintenanceDeps {
- MaintenanceFileContent | interface | export interface MaintenanceFileContent {
- MaintenanceFileRef | interface | export interface MaintenanceFileRef {
- MaintenanceFileReport | interface | export interface MaintenanceFileReport {
- MaintenanceFileStatus | type | export type MaintenanceFileStatus = "applied" | "skipped" | "conflict" | "error";
- MaintenanceL2State | type | export type MaintenanceL2State = "disabled" | "skipped-report" | "ran" | "failed";
- MaintenanceLogLevel | type | export type MaintenanceLogLevel = "info" | "warn" | "error";
- MaintenanceRejectedMerge | interface | export interface MaintenanceRejectedMerge {
- MaintenanceReport | interface | export interface MaintenanceReport {
- runMaintenance | function | export async function runMaintenance(

### 显著依赖

- ../../shared/memory-curate.js | src/memory/maintenance.ts:11
- ../../shared/messages.js | src/memory/maintenance.ts:3
- ./backup.js | src/memory/maintenance.ts:17
- ./curate-llm.js | src/memory/maintenance.ts:16
- ./maintenance-meta.js | src/memory/maintenance.ts:26
- node:fs/promises | src/memory/maintenance.ts:1
- node:path | src/memory/maintenance.ts:2

## Invariants

- 静态骨架仅含可验证事实；细节见符号与依赖索引。
- `src/memory/maintenance.ts` 的模块 ID 由仓库相对路径确定，行号不参与。

@.iflow/index/symbols.md
@.iflow/index/deps.md
