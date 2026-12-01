# 模块 shared/notifications.ts

- 路径: shared/notifications.ts
- 符号数: 11

## Responsibility

- 由源文件 `shared/notifications.ts` 静态提取生成；语义摘要待 LLM 补全。

## Coupled files

- shared/notifications.ts

## Contract

### 关键导出

- OS_NOTIFY_CONTENT_COOLDOWN_MS | const | export const OS_NOTIFY_CONTENT_COOLDOWN_MS = 60_000;
- OS_NOTIFY_THROTTLE_MS | const | export const OS_NOTIFY_THROTTLE_MS = 5_000;
- OsNotifyBlockReason | type | export type OsNotifyBlockReason = "watching" | "setting" | "focus" | "throttle" | "cooldown";
- OsNotifyDecision | interface | export interface OsNotifyDecision {
- OsNotifyEvent | type | export type OsNotifyEvent =
- OsNotifyGate | interface | export interface OsNotifyGate {
- gateOsNotification | function | export function gateOsNotification(args: {
- initOsNotifyGate | function | export function initOsNotifyGate(): OsNotifyGate {
- isDuplicateNotificationBlock | function | export function isDuplicateNotificationBlock(reason: OsNotifyBlockReason | undefined): boolean {
- isUserWatching | function | export function isUserWatching(panelVisible: boolean, windowFocused: boolean): boolean {
- osNotifyAllowed | function | export function osNotifyAllowed(event: OsNotifyEvent, setting: string): boolean {

### 显著依赖

- (none)

## Invariants

- 静态骨架仅含可验证事实；细节见符号与依赖索引。
- `shared/notifications.ts` 的模块 ID 由仓库相对路径确定，行号不参与。

@.iflow/index/symbols.md
@.iflow/index/deps.md
