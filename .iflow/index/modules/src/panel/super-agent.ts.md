# 模块 src/panel/super-agent.ts

- 路径: src/panel/super-agent.ts
- 符号数: 45

## Responsibility

- 由源文件 `src/panel/super-agent.ts` 静态提取生成；语义摘要待 LLM 补全。

## Coupled files

- ../../prompts/index.js (src/panel/super-agent.ts:72)
- ../../shared/context-window.js (src/panel/super-agent.ts:73)
- ../../shared/messages.js (src/panel/super-agent.ts:81)
- ../../shared/path-key.js (src/panel/super-agent.ts:74)
- ../../shared/session-state.js (src/panel/super-agent.ts:62)
- ../../shared/super-agent-guard.js (src/panel/super-agent.ts:71)
- ../../shared/super-agent.js (src/panel/super-agent.ts:118)
- ../acp/client.js (src/panel/super-agent.ts:47)
- ../acp/jsonrpc.js (src/panel/super-agent.ts:61)
- ../acp/protocol.js (src/panel/super-agent.ts:48)
- ./super-store.js (src/panel/super-agent.ts:156)
- ./worktree.js (src/panel/super-agent.ts:152)
- node:fs (src/panel/super-agent.ts:44)
- node:fs/promises (src/panel/super-agent.ts:46)
- node:path (src/panel/super-agent.ts:43)

## Contract

### 关键导出

- MAX_INLINE_IMAGE_BYTES | const | export const MAX_INLINE_IMAGE_BYTES = 5 * 1024 * 1024;
- ResolvedSuperSpawnPolicy | interface | export interface ResolvedSuperSpawnPolicy {
- SUPER_ACTIVITY_DIAG_THROTTLE_MS | const | export const SUPER_ACTIVITY_DIAG_THROTTLE_MS = 5_000;
- SUPER_ATTACHMENT_MAX_AGE_MS | const | export const SUPER_ATTACHMENT_MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000;
- SUPER_AUTO_RETRY_BACKOFF_MS | const | export const SUPER_AUTO_RETRY_BACKOFF_MS = 200;
- SUPER_DEPENDENCY_BLOCK_REASON | const | export const SUPER_DEPENDENCY_BLOCK_REASON = "上游任务失败，已跳过本任务";
- SUPER_DIR_MAX_AGE_MS | const | export const SUPER_DIR_MAX_AGE_MS = 14 * 24 * 60 * 60 * 1000;
- SUPER_MCP_READY_POLL_MS | const | export const SUPER_MCP_READY_POLL_MS = 120;
- SUPER_MCP_READY_TIMEOUT_MS | const | export const SUPER_MCP_READY_TIMEOUT_MS = 4_000;
- SUPER_MERGE_CHILD_DISALLOWED_TOOLS | const | export const SUPER_MERGE_CHILD_DISALLOWED_TOOLS: readonly string[] = Object.freeze([
- SUPER_PENDING_TIMEOUT_MS | const | export const SUPER_PENDING_TIMEOUT_MS = 5 * 60_000;
- SUPER_PERMISSION_TIMEOUT_MS | const | export const SUPER_PERMISSION_TIMEOUT_MS = 4 * 60_000;
- SUPER_PROGRESS_MAX_CHARS | const | export const SUPER_PROGRESS_MAX_CHARS = 4_000;
- SUPER_PROGRESS_THROTTLE_MS | const | export const SUPER_PROGRESS_THROTTLE_MS = 700;
- SUPER_STALL_WATCHDOG_PREPARE_MS | const | export const SUPER_STALL_WATCHDOG_PREPARE_MS = 5 * 60_000;
- SUPER_STALL_WATCHDOG_RUNNING_MS | const | export const SUPER_STALL_WATCHDOG_RUNNING_MS = 30 * 60_000;
- SUPER_TEXT_MAX_CHARS | const | export const SUPER_TEXT_MAX_CHARS = 120_000;
- StagedSuperAttachments | interface | export interface StagedSuperAttachments {
- SuperAgentDeps | interface | export interface SuperAgentDeps {
- SuperAgentManager | class | export class SuperAgentManager {
- SuperAnswer | interface | export interface SuperAnswer {
- SuperApprovalMode | type | export type SuperApprovalMode = "auto" | "supervised" | "deny";
- SuperCancelAllOptions | interface | export interface SuperCancelAllOptions {
- SuperCancelOutcome | type | export type SuperCancelOutcome =
- SuperClientFactory | type | export type SuperClientFactory = (params: {
- SuperPermissionDecision | type | export type SuperPermissionDecision = "allow_once" | "allow_always" | "deny" | "cancel";
- SuperPermissionRequest | interface | export interface SuperPermissionRequest {
- SuperResidueCount | interface | export interface SuperResidueCount {
- SuperResidueItem | interface | export interface SuperResidueItem {
- SuperResiduePurgeResult | interface | export interface SuperResiduePurgeResult {
- SuperRetryContext | interface | export interface SuperRetryContext {
- SuperSpawnPolicy | interface | export interface SuperSpawnPolicy {
- SuperSweepResult | interface | export interface SuperSweepResult {
- SuperWatchdogPhase | type | export type SuperWatchdogPhase = "prepare" | "running";
- awaitSuperPermissionDecision | function | export async function awaitSuperPermissionDecision(
- buildTaskPrompt | function | export function buildTaskPrompt(
- capTail | function | export function capTail(text: string, max: number): string {
- classifySuperFailureKind | function | export function classifySuperFailureKind(error: string): SuperFailureKind {
- describeKeptLocalChanges | function | export function describeKeptLocalChanges(
- normalizeDisallowedTools | function | export function normalizeDisallowedTools(raw?: readonly unknown[] | null): string[] {
- resolvePermissionResponse | function | export function resolvePermissionResponse(
- resolveSpawnPolicy | function | export function resolveSpawnPolicy(
- superMergeChildPolicy | function | export function superMergeChildPolicy(): SuperSpawnPolicy {
- toSuperPermissionRequest | function | export function toSuperPermissionRequest(request: RequestPermissionRequest): SuperPermissionRequest {
- waitForChildMcpReady | function | export async function waitForChildMcpReady(options: {

### 显著依赖

- ../../prompts/index.js | src/panel/super-agent.ts:72
- ../../shared/context-window.js | src/panel/super-agent.ts:73
- ../../shared/messages.js | src/panel/super-agent.ts:81
- ../../shared/path-key.js | src/panel/super-agent.ts:74
- ../../shared/session-state.js | src/panel/super-agent.ts:62
- ../../shared/super-agent-guard.js | src/panel/super-agent.ts:71
- ../../shared/super-agent.js | src/panel/super-agent.ts:118
- ../acp/client.js | src/panel/super-agent.ts:47
- ../acp/jsonrpc.js | src/panel/super-agent.ts:61
- ../acp/protocol.js | src/panel/super-agent.ts:48
- ./super-store.js | src/panel/super-agent.ts:156
- ./worktree.js | src/panel/super-agent.ts:152
- node:fs | src/panel/super-agent.ts:44
- node:fs/promises | src/panel/super-agent.ts:46
- node:path | src/panel/super-agent.ts:43

## Invariants

- 静态骨架仅含可验证事实；细节见符号与依赖索引。
- `src/panel/super-agent.ts` 的模块 ID 由仓库相对路径确定，行号不参与。

@.iflow/index/symbols.md
@.iflow/index/deps.md
