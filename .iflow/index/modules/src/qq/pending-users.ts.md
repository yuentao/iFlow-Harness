# 模块 src/qq/pending-users.ts

- 路径: src/qq/pending-users.ts
- 符号数: 11

## Responsibility

- 由源文件 `src/qq/pending-users.ts` 静态提取生成；语义摘要待 LLM 补全。

## Coupled files

- node:crypto (src/qq/pending-users.ts:23)
- node:fs/promises (src/qq/pending-users.ts:24)
- node:path (src/qq/pending-users.ts:25)

## Contract

### 关键导出

- QQ_PENDING_DROPPED_TOAST_COOLDOWN_MS | const | export const QQ_PENDING_DROPPED_TOAST_COOLDOWN_MS = 10 * 60_000;
- QQ_PENDING_MAX_REJECTED | const | export const QQ_PENDING_MAX_REJECTED = 100;
- QQ_PENDING_MAX_USERS | const | export const QQ_PENDING_MAX_USERS = 50;
- QQ_PENDING_PREVIEW_CHARS | const | export const QQ_PENDING_PREVIEW_CHARS = 80;
- QQ_PENDING_TTL_MS | const | export const QQ_PENDING_TTL_MS = 7 * 24 * 60 * 60 * 1000;
- QqPendingAddOutcome | interface | export interface QqPendingAddOutcome {
- QqPendingUser | interface | export interface QqPendingUser {
- QqPendingUserInput | interface | export interface QqPendingUserInput {
- QqPendingUserStore | class | export class QqPendingUserStore {
- QqPendingUserStoreOptions | interface | export interface QqPendingUserStoreOptions {
- truncateQqPreview | function | export function truncateQqPreview(

### 显著依赖

- node:crypto | src/qq/pending-users.ts:23
- node:fs/promises | src/qq/pending-users.ts:24
- node:path | src/qq/pending-users.ts:25

## Invariants

- 静态骨架仅含可验证事实；细节见符号与依赖索引。
- `src/qq/pending-users.ts` 的模块 ID 由仓库相对路径确定，行号不参与。

@.iflow/index/symbols.md
@.iflow/index/deps.md
