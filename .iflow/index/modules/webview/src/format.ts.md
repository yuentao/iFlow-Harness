# 模块 webview/src/format.ts

- 路径: webview/src/format.ts
- 符号数: 11

## Responsibility

- 由源文件 `webview/src/format.ts` 静态提取生成；语义摘要待 LLM 补全。

## Coupled files

- ../../shared/messages (webview/src/format.ts:16)
- ../../shared/super-agent (webview/src/format.ts:17)
- ../../shared/super-board (webview/src/format.ts:18)
- ./i18n (webview/src/format.ts:19)

## Contract

### 关键导出

- assetKindLabel | function | export function assetKindLabel(kind: AssetKind): string {
- diagnosticKindLabel | function | export function diagnosticKindLabel(kind: string): string {
- failureKindLabel | function | export function failureKindLabel(kind: SuperBoardFailureKind): string {
- fmtTokens | function | export function fmtTokens(n: number): string {
- formatCost | function | export function formatCost(usd: number): string {
- formatCostPrecise | function | export function formatCostPrecise(usd: number): string {
- formatTime | function | export function formatTime(ms: number | null): string {
- mcpStatusLabel | function | export function mcpStatusLabel(
- scopeLabel | function | export function scopeLabel(scope: MemoryScope | AssetScope, long = false): string {
- superStatusLabel | function | export function superStatusLabel(session: SuperSessionUi): string {
- turnStatusLabel | function | export function turnStatusLabel(status: TurnChangeUi["status"]): string {

### 显著依赖

- ../../shared/messages | webview/src/format.ts:16
- ../../shared/super-agent | webview/src/format.ts:17
- ../../shared/super-board | webview/src/format.ts:18
- ./i18n | webview/src/format.ts:19

## Invariants

- 静态骨架仅含可验证事实；细节见符号与依赖索引。
- `webview/src/format.ts` 的模块 ID 由仓库相对路径确定，行号不参与。

@.iflow/index/symbols.md
@.iflow/index/deps.md
