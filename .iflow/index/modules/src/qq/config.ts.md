# 模块 src/qq/config.ts

- 路径: src/qq/config.ts
- 符号数: 10

## Responsibility

- 由源文件 `src/qq/config.ts` 静态提取生成；语义摘要待 LLM 补全。

## Coupled files

- ../../shared/qq-access.js (src/qq/config.ts:30)
- ../../shared/qq-task.js (src/qq/config.ts:34)
- node:path (src/qq/config.ts:26)
- vscode (src/qq/config.ts:25)

## Contract

### 关键导出

- QQ_SECRET_KEYS | const | export const QQ_SECRET_KEYS = {
- QqConfig | interface | export interface QqConfig {
- QqConfigIssue | interface | export interface QqConfigIssue {
- QqConfigIssueCode | type | export type QqConfigIssueCode =
- QqConfigIssueSeverity | type | export type QqConfigIssueSeverity = "error" | "warning";
- QqNormalizeResult | interface | export interface QqNormalizeResult {
- checkQqStartupGate | function | export function checkQqStartupGate(
- isWorkspaceCompatible | function | export function isWorkspaceCompatible(
- normalizeQqConfig | function | export function normalizeQqConfig(raw: Record<string, unknown>): QqNormalizeResult {
- validateQqConfig | function | export function validateQqConfig(

### 显著依赖

- ../../shared/qq-access.js | src/qq/config.ts:30
- ../../shared/qq-task.js | src/qq/config.ts:34
- node:path | src/qq/config.ts:26
- vscode | src/qq/config.ts:25

## Invariants

- 静态骨架仅含可验证事实；细节见符号与依赖索引。
- `src/qq/config.ts` 的模块 ID 由仓库相对路径确定，行号不参与。

@.iflow/index/symbols.md
@.iflow/index/deps.md
