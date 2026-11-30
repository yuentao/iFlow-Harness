# 模块 src/qq/qqbot/ws-transport.ts

- 路径: src/qq/qqbot/ws-transport.ts
- 符号数: 9

## Responsibility

- 由源文件 `src/qq/qqbot/ws-transport.ts` 静态提取生成；语义摘要待 LLM 补全。

## Coupled files

- ./adapter.js (src/qq/qqbot/ws-transport.ts:21)
- node:http (src/qq/qqbot/ws-transport.ts:18)
- node:https (src/qq/qqbot/ws-transport.ts:19)
- ws (src/qq/qqbot/ws-transport.ts:20)

## Contract

### 关键导出

- DEFAULT_QQBOT_HTTP_TIMEOUT_MS | const | export const DEFAULT_QQBOT_HTTP_TIMEOUT_MS = 15_000;
- DEFAULT_QQBOT_MAX_PENDING_FRAMES | const | export const DEFAULT_QQBOT_MAX_PENDING_FRAMES = 64;
- DEFAULT_QQBOT_MAX_RESPONSE_BYTES | const | export const DEFAULT_QQBOT_MAX_RESPONSE_BYTES = 1 * 1024 * 1024;
- NodeQqBotMultipartDeps | interface | export interface NodeQqBotMultipartDeps {
- NodeQqBotTransportDeps | interface | export interface NodeQqBotTransportDeps {
- QqBotHttpError | class | export class QqBotHttpError extends Error {
- QqBotMultipartPoster | interface | export interface QqBotMultipartPoster {
- createNodeQqBotMultipartPoster | function | export function createNodeQqBotMultipartPoster(
- createNodeQqBotTransport | function | export function createNodeQqBotTransport(deps: NodeQqBotTransportDeps = {}): QqBotTransport {

### 显著依赖

- ./adapter.js | src/qq/qqbot/ws-transport.ts:21
- node:http | src/qq/qqbot/ws-transport.ts:18
- node:https | src/qq/qqbot/ws-transport.ts:19
- ws | src/qq/qqbot/ws-transport.ts:20

## Invariants

- 静态骨架仅含可验证事实；细节见符号与依赖索引。
- `src/qq/qqbot/ws-transport.ts` 的模块 ID 由仓库相对路径确定，行号不参与。

@.iflow/index/symbols.md
@.iflow/index/deps.md
