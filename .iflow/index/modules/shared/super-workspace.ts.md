# 模块 shared/super-workspace.ts

- 路径: shared/super-workspace.ts
- 符号数: 11

## Responsibility

- 由源文件 `shared/super-workspace.ts` 静态提取生成；语义摘要待 LLM 补全。

## Coupled files

- shared/super-workspace.ts

## Contract

### 关键导出

- SuperWorkspaceCandidate | interface | export interface SuperWorkspaceCandidate {
- SuperWorkspaceEnsure | type | export type SuperWorkspaceEnsure = (
- SuperWorkspaceEnsureOutcome | type | export type SuperWorkspaceEnsureOutcome =
- SuperWorkspaceFailure | type | export type SuperWorkspaceFailure =
- SuperWorkspaceFallback | interface | export interface SuperWorkspaceFallback {
- SuperWorkspaceOrigin | type | export type SuperWorkspaceOrigin = "configured" | "builtin";
- SuperWorkspacePlan | type | export type SuperWorkspacePlan =
- SuperWorkspaceResolution | type | export type SuperWorkspaceResolution =
- isAbsoluteWorkspacePath | function | export function isAbsoluteWorkspacePath(value: string): boolean {
- planSuperWorkspaceRoot | function | export function planSuperWorkspaceRoot(
- resolveSuperWorkspaceRoot | function | export async function resolveSuperWorkspaceRoot(

### 显著依赖

- (none)

## Invariants

- 静态骨架仅含可验证事实；细节见符号与依赖索引。
- `shared/super-workspace.ts` 的模块 ID 由仓库相对路径确定，行号不参与。

@.iflow/index/symbols.md
@.iflow/index/deps.md
