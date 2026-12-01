# 模块 src/memory/maintenance-scheduler.ts

- 路径: src/memory/maintenance-scheduler.ts
- 符号数: 10

## Responsibility

- 由源文件 `src/memory/maintenance-scheduler.ts` 静态提取生成；语义摘要待 LLM 补全。

## Coupled files

- ../../shared/memory-curate.js (src/memory/maintenance-scheduler.ts:6)
- ./files.js (src/memory/maintenance-scheduler.ts:1)
- ./maintenance.js (src/memory/maintenance-scheduler.ts:7)

## Contract

### 关键导出

- DEFAULT_TICK_MINUTES | const | export const DEFAULT_TICK_MINUTES = 1;
- DEFAULT_TOTAL_TOKEN_BUDGET | const | export const DEFAULT_TOTAL_TOKEN_BUDGET = 12_000;
- MAX_CONSECUTIVE_FAILURES | const | export const MAX_CONSECUTIVE_FAILURES = 3;
- MIN_CAPACITY_COOLDOWN_MS | const | export const MIN_CAPACITY_COOLDOWN_MS = 6 * 60 * 60 * 1000;
- MaintenanceScheduler | class | export class MaintenanceScheduler {
- MaintenanceSchedulerOptions | interface | export interface MaintenanceSchedulerOptions {
- SchedulerState | interface | export interface SchedulerState extends ScheduleState {
- capacityCooldownMs | function | export function capacityCooldownMs(intervalDays: number): number {
- loadState | function | export async function loadState(statePath: string): Promise<SchedulerState> {
- saveState | function | export async function saveState(statePath: string, state: SchedulerState): Promise<void> {

### 显著依赖

- ../../shared/memory-curate.js | src/memory/maintenance-scheduler.ts:6
- ./files.js | src/memory/maintenance-scheduler.ts:1
- ./maintenance.js | src/memory/maintenance-scheduler.ts:7

## Invariants

- 静态骨架仅含可验证事实；细节见符号与依赖索引。
- `src/memory/maintenance-scheduler.ts` 的模块 ID 由仓库相对路径确定，行号不参与。

@.iflow/index/symbols.md
@.iflow/index/deps.md
