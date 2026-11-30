# 模块 src/acp/complete.ts

- 路径: src/acp/complete.ts
- 符号数: 8

## Responsibility

- 由源文件 `src/acp/complete.ts` 静态提取生成；语义摘要待 LLM 补全。

## Coupled files

- ../../shared/reasoning-salvage.js (src/acp/complete.ts:5)
- ../../shared/url.js (src/acp/complete.ts:4)
- ./jsonrpc.js (src/acp/complete.ts:3)
- ./models-query.js (src/acp/complete.ts:6)
- node:http (src/acp/complete.ts:1)
- node:https (src/acp/complete.ts:2)
- nothing ever arrived (src/acp/complete.ts:243)

## Contract

### 关键导出

- CompletionOptions | interface | export interface CompletionOptions {
- CompletionResult | interface | export interface CompletionResult {
- ReasoningBuffer | interface | export interface ReasoningBuffer {
- ThinkingMode | type | export type ThinkingMode = "thinking-disabled" | "chat-template" | "none";
- deepMergeExtraBody | function | export function deepMergeExtraBody(
- normalizeCompletionsUrl | function | export function normalizeCompletionsUrl(baseUrl: string): string {
- parseSseLine | function | export function parseSseLine(line: string, reasoning?: ReasoningBuffer): string | "done" | null {
- streamChatCompletion | function | export async function streamChatCompletion(

### 显著依赖

- ../../shared/reasoning-salvage.js | src/acp/complete.ts:5
- ../../shared/url.js | src/acp/complete.ts:4
- ./jsonrpc.js | src/acp/complete.ts:3
- ./models-query.js | src/acp/complete.ts:6
- node:http | src/acp/complete.ts:1
- node:https | src/acp/complete.ts:2
- nothing ever arrived | src/acp/complete.ts:243

## Invariants

- 静态骨架仅含可验证事实；细节见符号与依赖索引。
- `src/acp/complete.ts` 的模块 ID 由仓库相对路径确定，行号不参与。

@.iflow/index/symbols.md
@.iflow/index/deps.md
