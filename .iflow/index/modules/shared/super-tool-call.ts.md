# 模块 shared/super-tool-call.ts

- 路径: shared/super-tool-call.ts
- 符号数: 12

## Responsibility

- 由源文件 `shared/super-tool-call.ts` 静态提取生成；语义摘要待 LLM 补全。

## Coupled files

- ./super-agent.js (shared/super-tool-call.ts:29)

## Contract

### 关键导出

- SuperToolCallFailure | interface | export interface SuperToolCallFailure {
- SuperToolCallKind | type | export type SuperToolCallKind = "dispatch" | "actions";
- SuperToolCallKindResolution | type | export type SuperToolCallKindResolution = SuperToolCallKind | "conflict";
- SuperToolCallPayload | interface | export interface SuperToolCallPayload {
- SuperToolCallResult | type | export type SuperToolCallResult = ({ ok: true } & SuperToolCallPayload) | SuperToolCallFailure;
- classifySuperToolArgs | function | export function classifySuperToolArgs(args: unknown): SuperToolCallKind | null {
- classifySuperToolName | function | export function classifySuperToolName(name: string): SuperToolCallKind | null {
- classifySuperToolTitle | function | export function classifySuperToolTitle(title: string): SuperToolCallKind | null {
- parseSuperDelegationTasks | function | export function parseSuperDelegationTasks(args: unknown): SuperTaskSpec[] | null {
- parseSuperToolCall | function | export function parseSuperToolCall(
- resolveSuperToolCallKind | function | export function resolveSuperToolCallKind(
- synthesizeSuperToolCallBlock | function | export function synthesizeSuperToolCallBlock(

### 显著依赖

- ./super-agent.js | shared/super-tool-call.ts:29

## Invariants

- 静态骨架仅含可验证事实；细节见符号与依赖索引。
- `shared/super-tool-call.ts` 的模块 ID 由仓库相对路径确定，行号不参与。

@.iflow/index/symbols.md
@.iflow/index/deps.md
