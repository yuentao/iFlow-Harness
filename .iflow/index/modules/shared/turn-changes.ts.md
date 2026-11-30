# 模块 shared/turn-changes.ts

- 路径: shared/turn-changes.ts
- 符号数: 6

## Responsibility

- 由源文件 `shared/turn-changes.ts` 静态提取生成；语义摘要待 LLM 补全。

## Coupled files

- ./hunks.js (shared/turn-changes.ts:1)
- ./messages.js (shared/turn-changes.ts:2)

## Contract

### 关键导出

- canReviewTurn | function | export function canReviewTurn(state: SessionState, userBlockId: string): boolean {
- collectTurnChanges | function | export function collectTurnChanges(blocks: readonly Block[], userBlockId: string): TurnChangeUi[] {
- collectTurnToolBlocks | function | export function collectTurnToolBlocks(blocks: readonly Block[], userBlockId: string): ToolBlock[] {
- isLatestTurn | function | export function isLatestTurn(blocks: readonly Block[], userBlockId: string): boolean {
- turnChangeKey | function | export function turnChangeKey(block: ToolBlock): string {
- turnsWithChanges | function | export function turnsWithChanges(blocks: readonly Block[]): Set<string> {

### 显著依赖

- ./hunks.js | shared/turn-changes.ts:1
- ./messages.js | shared/turn-changes.ts:2

## Invariants

- 静态骨架仅含可验证事实；细节见符号与依赖索引。
- `shared/turn-changes.ts` 的模块 ID 由仓库相对路径确定，行号不参与。

@.iflow/index/symbols.md
@.iflow/index/deps.md
