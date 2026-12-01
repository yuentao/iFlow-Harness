# 模块 src/qq/qqbot/adapter.ts

- 路径: src/qq/qqbot/adapter.ts
- 符号数: 13

## Responsibility

- 由源文件 `src/qq/qqbot/adapter.ts` 静态提取生成；语义摘要待 LLM 补全。

## Coupled files

- ../adapter/types.js (src/qq/qqbot/adapter.ts:42)
- ../translate.js (src/qq/qqbot/adapter.ts:41)
- ./protocol.js (src/qq/qqbot/adapter.ts:59)
- node:fs/promises (src/qq/qqbot/adapter.ts:40)

## Contract

### 关键导出

- DEFAULT_HEARTBEAT_MAX_MISSED_ACKS | const | export const DEFAULT_HEARTBEAT_MAX_MISSED_ACKS = 1;
- DEFAULT_QQBOT_HANDSHAKE_TIMEOUT_MS | const | export const DEFAULT_QQBOT_HANDSHAKE_TIMEOUT_MS = 20_000;
- DEFAULT_QQBOT_RESUME_HANDSHAKE_TIMEOUT_MS | const | export const DEFAULT_QQBOT_RESUME_HANDSHAKE_TIMEOUT_MS = 8_000;
- DEFAULT_QQBOT_RESUME_MAX_FAILURES | const | export const DEFAULT_QQBOT_RESUME_MAX_FAILURES = 1;
- DEFAULT_RECONNECT_MAX_DELAY_MS | const | export const DEFAULT_RECONNECT_MAX_DELAY_MS = 8_000;
- QQBOT_INTENTS | const | export const QQBOT_INTENTS = 1 << 25;
- QQBOT_OP | const | export const QQBOT_OP = {
- QqBotAdapter | class | export class QqBotAdapter implements ChannelAdapter {
- QqBotAdapterDeps | interface | export interface QqBotAdapterDeps {
- QqBotEventHandler | type | export type QqBotEventHandler = (inbound: InboundMessage) => void | Promise<void>;
- QqBotSocket | interface | export interface QqBotSocket {
- QqBotTransport | interface | export interface QqBotTransport {
- TOKEN_REFRESH_SKEW_MS | const | export const TOKEN_REFRESH_SKEW_MS = 5 * 60 * 1000;

### 显著依赖

- ../adapter/types.js | src/qq/qqbot/adapter.ts:42
- ../translate.js | src/qq/qqbot/adapter.ts:41
- ./protocol.js | src/qq/qqbot/adapter.ts:59
- node:fs/promises | src/qq/qqbot/adapter.ts:40

## Invariants

- 静态骨架仅含可验证事实；细节见符号与依赖索引。
- `src/qq/qqbot/adapter.ts` 的模块 ID 由仓库相对路径确定，行号不参与。

@.iflow/index/symbols.md
@.iflow/index/deps.md
