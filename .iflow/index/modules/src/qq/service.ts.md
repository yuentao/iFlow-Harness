# 模块 src/qq/service.ts

- 路径: src/qq/service.ts
- 符号数: 55

## Responsibility

- 由源文件 `src/qq/service.ts` 静态提取生成；语义摘要待 LLM 补全。

## Coupled files

- ../../shared/messages.js (src/qq/service.ts:62)
- ../../shared/qq-access.js (src/qq/service.ts:55)
- ../../shared/qq-command.js (src/qq/service.ts:61)
- ../../shared/qq-task.js (src/qq/service.ts:54)
- ../panel/super-agent.js (src/qq/service.ts:79)
- ./adapter/types.js (src/qq/service.ts:29)
- ./config.js (src/qq/service.ts:30)
- ./pending-users.js (src/qq/service.ts:31)
- ./store.js (src/qq/service.ts:32)
- ./translate.js (src/qq/service.ts:68)
- ./wiring.js (src/qq/service.ts:67)
- node:crypto (src/qq/service.ts:28)

## Contract

### 关键导出

- QQ_ANSWER_TIMEOUT_MS | const | export const QQ_ANSWER_TIMEOUT_MS = QQ_APPROVAL_TIMEOUT_MINUTES * 60_000;
- QQ_APPROVAL_MAX_ATTEMPTS | const | export const QQ_APPROVAL_MAX_ATTEMPTS = 3;
- QQ_APPROVAL_TIMEOUT_MS | const | export const QQ_APPROVAL_TIMEOUT_MS = QQ_APPROVAL_TIMEOUT_MINUTES * 60_000;
- QQ_COMPRESSED_CHUNK_MAX_CHARS | const | export const QQ_COMPRESSED_CHUNK_MAX_CHARS = 1_200;
- QQ_DEFAULT_RETENTION_DAYS | const | export const QQ_DEFAULT_RETENTION_DAYS = 30;
- QQ_DELIVERY_ATTEMPTS | const | export const QQ_DELIVERY_ATTEMPTS = 3;
- QQ_DELIVERY_RETRY_DELAY_MS | const | export const QQ_DELIVERY_RETRY_DELAY_MS = 400;
- QQ_EMPTY_SUMMARY_NOTICE | const | export const QQ_EMPTY_SUMMARY_NOTICE = "（执行体未返回摘要内容）";
- QQ_IDEMPOTENCY_TTL_MS | const | export const QQ_IDEMPOTENCY_TTL_MS = QQ_DEFAULT_RETENTION_DAYS * 24 * 60 * 60_000;
- QQ_MAIN_FINAL_EMPTY_NOTICE | const | export const QQ_MAIN_FINAL_EMPTY_NOTICE = "超流体任务已完成，但未产生可转发的正文摘要。";
- QQ_MAIN_INJECT_TIMEOUT_MS | const | export const QQ_MAIN_INJECT_TIMEOUT_MS = 2 * 60 * 60_000;
- QQ_MAIN_TURN_TEXT_BRANCH | const | export const QQ_MAIN_TURN_TEXT_BRANCH = "main-turn-text";
- QQ_MAIN_TURN_TEXT_MIN_CHARS | const | export const QQ_MAIN_TURN_TEXT_MIN_CHARS = 2;
- QQ_MAX_DELIVERED_FINGERPRINTS_PER_SLOT | const | export const QQ_MAX_DELIVERED_FINGERPRINTS_PER_SLOT = 32;
- QQ_MAX_TRACKED_IDEMPOTENCY_KEYS | const | export const QQ_MAX_TRACKED_IDEMPOTENCY_KEYS = 5_000;
- QQ_MAX_TRACKED_PROGRESS_SLOTS | const | export const QQ_MAX_TRACKED_PROGRESS_SLOTS = 500;
- QQ_MAX_TRACKED_RATE_SENDERS | const | export const QQ_MAX_TRACKED_RATE_SENDERS = 1_000;
- QQ_MAX_TRACKED_RECENT_OUTBOUND | const | export const QQ_MAX_TRACKED_RECENT_OUTBOUND = 500;
- QQ_OUTBOUND_SIMILAR_MIN_CHARS | const | export const QQ_OUTBOUND_SIMILAR_MIN_CHARS = 8;
- QQ_OUTBOUND_SIMILAR_THRESHOLD | const | export const QQ_OUTBOUND_SIMILAR_THRESHOLD = 0.4;
- QQ_OUTBOUND_SIMILAR_WINDOW_MS | const | export const QQ_OUTBOUND_SIMILAR_WINDOW_MS = 15_000;
- QQ_PANEL_FULL_CONTENT_NOTICE | const | export const QQ_PANEL_FULL_CONTENT_NOTICE = "（完整内容见 iFlow 面板）";
- QQ_PROGRESS_REFRESH_MIN_INTERVAL_MS | const | export const QQ_PROGRESS_REFRESH_MIN_INTERVAL_MS = 60_000;
- QQ_PROMPT_PREVIEW_CHARS | const | export const QQ_PROMPT_PREVIEW_CHARS = 80;
- QQ_READONLY_DISALLOWED_TOOLS | const | export const QQ_READONLY_DISALLOWED_TOOLS: readonly string[] = [
- QQ_RECENT_TASK_LIMIT | const | export const QQ_RECENT_TASK_LIMIT = 5;
- QQ_RESULT_CHANGED_WHILE_DELIVERING | const | export const QQ_RESULT_CHANGED_WHILE_DELIVERING =
- QQ_RESULT_RESTORE_RETRY_MS | const | export const QQ_RESULT_RESTORE_RETRY_MS = 10 * 60_000;
- QQ_RESULT_UNDELIVERED | const | export const QQ_RESULT_UNDELIVERED = "结果未能送达 QQ（被动回复与主动消息均失败）";
- QQ_UNBIND_CONFIRM_TIMEOUT_MS | const | export const QQ_UNBIND_CONFIRM_TIMEOUT_MS = 5 * 60_000;
- QqDeliveryOutcome | interface | export interface QqDeliveryOutcome {
- QqDeliveryPlan | type | export type QqDeliveryPlan =
- QqDiscardResult | interface | export interface QqDiscardResult {
- QqMainInjectInput | interface | export interface QqMainInjectInput {
- QqMainInjectResult | interface | export interface QqMainInjectResult {
- QqRemoteQuestion | interface | export interface QqRemoteQuestion {
- QqRemoteQuestionInput | interface | export interface QqRemoteQuestionInput {
- QqService | class | export class QqService {
- QqServiceDeliverInput | interface | export interface QqServiceDeliverInput {
- QqServiceDispatchInput | interface | export interface QqServiceDispatchInput {
- QqServiceDispatchResult | interface | export interface QqServiceDispatchResult {
- QqServiceHost | interface | export interface QqServiceHost {
- QqServiceOptions | interface | export interface QqServiceOptions {
- QqServiceTaskOutcome | interface | export interface QqServiceTaskOutcome {
- QqTaskAction | type | export type QqTaskAction =
- buildQqMainPrompt | function | export function buildQqMainPrompt(task: QqTask): string {
- compressQqChunk | function | export function compressQqChunk(chunk: string, profile: QqDetailProfile): string {
- fingerprintChunks | function | export function fingerprintChunks(chunks: readonly string[]): string {
- fingerprintText | function | export function fingerprintText(text: string): string {
- formatQqQuestionNotice | function | export function formatQqQuestionNotice(
- normalizeQqOutboundText | function | export function normalizeQqOutboundText(text: string): string {
- qqDetailProfile | function | export function qqDetailProfile(value: string | undefined): QqDetailProfile {
- qqOutboundSimilarity | function | export function qqOutboundSimilarity(a: string, b: string): number {
- qqSpawnPolicyFor | function | export function qqSpawnPolicyFor(remotePolicy: string | undefined): {
- qqTaskProjectionChanged | function | export function qqTaskProjectionChanged(a: QqTask, b: QqTask): boolean {

### 显著依赖

- ../../shared/messages.js | src/qq/service.ts:62
- ../../shared/qq-access.js | src/qq/service.ts:55
- ../../shared/qq-command.js | src/qq/service.ts:61
- ../../shared/qq-task.js | src/qq/service.ts:54
- ../panel/super-agent.js | src/qq/service.ts:79
- ./adapter/types.js | src/qq/service.ts:29
- ./config.js | src/qq/service.ts:30
- ./pending-users.js | src/qq/service.ts:31
- ./store.js | src/qq/service.ts:32
- ./translate.js | src/qq/service.ts:68
- ./wiring.js | src/qq/service.ts:67
- node:crypto | src/qq/service.ts:28

## Invariants

- 静态骨架仅含可验证事实；细节见符号与依赖索引。
- `src/qq/service.ts` 的模块 ID 由仓库相对路径确定，行号不参与。

@.iflow/index/symbols.md
@.iflow/index/deps.md
