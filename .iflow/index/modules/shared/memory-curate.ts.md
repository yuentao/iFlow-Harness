# 模块 shared/memory-curate.ts

- 路径: shared/memory-curate.ts
- 符号数: 13

## Responsibility

- 由源文件 `shared/memory-curate.ts` 静态提取生成；语义摘要待 LLM 补全。

## Coupled files

- ./memory-format.js (shared/memory-curate.ts:28)
- gpt-tokenizer (shared/memory-curate.ts:1)

## Contract

### 关键导出

- CurateOptions | interface | export interface CurateOptions {
- CurationAction | type | export type CurationAction =
- CurationPlan | interface | export interface CurationPlan {
- ManagedFact | interface | export interface ManagedFact {
- ScheduleState | interface | export interface ScheduleState {
- applyCurationPlan | function | export function applyCurationPlan(markdown: string, plan: CurationPlan): string {
- computeNextPlanAt | function | export function computeNextPlanAt(lastRunAt: string | undefined, intervalDays: number): string {
- estimateMarkdownTokens | function | export function estimateMarkdownTokens(markdown: string): number {
- factFingerprint | function | export function factFingerprint(text: string): string {
- normalizeFactText | const | export const normalizeFactText = normalizeFact;
- parseManagedFacts | function | export function parseManagedFacts(markdown: string): ManagedFact[] {
- planCuration | function | export function planCuration(
- shouldRunCuration | function | export function shouldRunCuration(

### 显著依赖

- ./memory-format.js | shared/memory-curate.ts:28
- gpt-tokenizer | shared/memory-curate.ts:1

## Invariants

- 静态骨架仅含可验证事实；细节见符号与依赖索引。
- `shared/memory-curate.ts` 的模块 ID 由仓库相对路径确定，行号不参与。

@.iflow/index/symbols.md
@.iflow/index/deps.md
