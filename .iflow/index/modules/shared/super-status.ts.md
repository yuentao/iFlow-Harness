# 模块 shared/super-status.ts

- 路径: shared/super-status.ts
- 符号数: 7

## Responsibility

- 由源文件 `shared/super-status.ts` 静态提取生成；语义摘要待 LLM 补全。

## Coupled files

- shared/super-status.ts

## Contract

### 关键导出

- QQ_SUPER_TERMINAL_STATUSES | const | export const QQ_SUPER_TERMINAL_STATUSES: readonly string[] = [
- SUPER_STATUS_ALIASES | const | export const SUPER_STATUS_ALIASES: Readonly<Record<string, SuperStatus>> = {
- SUPER_TERMINAL_STATUSES | const | export const SUPER_TERMINAL_STATUSES: readonly SuperStatus[] = [
- SuperStatus | type | export type SuperStatus =
- isTerminalSuperStatus | function | export function isTerminalSuperStatus(status: string | null | undefined): boolean {
- normalizeSuperStatus | function | export function normalizeSuperStatus(status: string | null | undefined): string {
- superStatusKey | function | export function superStatusKey(status: string | null | undefined): string {

### 显著依赖

- (none)

## Invariants

- 静态骨架仅含可验证事实；细节见符号与依赖索引。
- `shared/super-status.ts` 的模块 ID 由仓库相对路径确定，行号不参与。

@.iflow/index/symbols.md
@.iflow/index/deps.md
