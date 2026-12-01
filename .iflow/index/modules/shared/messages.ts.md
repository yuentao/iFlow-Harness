# 模块 shared/messages.ts

- 路径: shared/messages.ts
- 符号数: 104

## Responsibility

- 由源文件 `shared/messages.ts` 静态提取生成；语义摘要待 LLM 补全。

## Coupled files

- ../src/acp/protocol.js (shared/messages.ts:19)
- ./qq-access.js (shared/messages.ts:24)
- ./super-agent.js (shared/messages.ts:25)
- this prompt is merely a prefix of some other turn (shared/messages.ts:3160)

## Contract

### 关键导出

- AGENT_ATTACHMENT_HEADER | const | export const AGENT_ATTACHMENT_HEADER =
- AgentStatus | type | export type AgentStatus = "connecting" | "idle" | "streaming" | "error";
- AssetContentFields | interface | export interface AssetContentFields {
- AssetKind | type | export type AssetKind = "command" | "agent" | "skill";
- AssetScope | type | export type AssetScope = "global" | "project";
- AssetUi | interface | export interface AssetUi {
- AssetsStateUi | interface | export interface AssetsStateUi {
- AuthProfileUi | interface | export interface AuthProfileUi {
- AuthUiState | interface | export interface AuthUiState {
- Block | type | export type Block =
- BlockBase | interface | export interface BlockBase {
- CheckpointUi | interface | export interface CheckpointUi {
- CompressionBlock | interface | export interface CompressionBlock extends BlockBase {
- ContextKind | type | export type ContextKind = "code" | "folder" | "problems" | "git" | "url" | "terminal";
- ContextRefUi | interface | export interface ContextRefUi {
- ContextWindowOverridesUi | interface | export interface ContextWindowOverridesUi {
- DiffHunkUi | interface | export interface DiffHunkUi {
- EVICT_BUDGET_CHARS | const | export const EVICT_BUDGET_CHARS = 4_000_000;
- EVICT_KEEP_BLOCKS | const | export const EVICT_KEEP_BLOCKS = 200;
- EVICT_MIN_KEEP | const | export const EVICT_MIN_KEEP = 20;
- ErrorAdviceUi | interface | export interface ErrorAdviceUi {
- FileHitUi | interface | export interface FileHitUi {
- HostSettingsUi | interface | export interface HostSettingsUi {
- HostToWebview | type | export type HostToWebview =
- InitializingReason | type | export type InitializingReason =
- InjectedContextBlock | interface | export interface InjectedContextBlock extends BlockBase {
- InjectedContextItem | interface | export interface InjectedContextItem {
- InjectedPromptSection | interface | export interface InjectedPromptSection {
- KnowledgeDocUi | interface | export interface KnowledgeDocUi {
- KnowledgeStateUi | interface | export interface KnowledgeStateUi {
- MAX_TOOL_OUTPUT_DISPLAY_CHARS | const | export const MAX_TOOL_OUTPUT_DISPLAY_CHARS = 64 * 1024;
- MEMORY_CURATE_COMPOSER_ID_BASE | const | export const MEMORY_CURATE_COMPOSER_ID_BASE = 1_000_000;
- McpScope | type | export type McpScope = "global" | "project";
- McpStatusUi | interface | export interface McpStatusUi {
- MemoryCandidateUi | interface | export interface MemoryCandidateUi {
- MemoryCategory | type | export type MemoryCategory = "preference" | "convention" | "decision" | "gotcha" | "other";
- MemoryFactUi | interface | export interface MemoryFactUi {
- MemoryFileRole | type | export type MemoryFileRole = "primary" | "additional" | "hierarchy" | "legacy";
- MemoryFileUi | interface | export interface MemoryFileUi {
- MemoryScope | type | export type MemoryScope = "global" | "project";
- MemoryStateUi | interface | export interface MemoryStateUi {
- ModelInfoUi | interface | export interface ModelInfoUi {
- ModelMetadataSource | type | export type ModelMetadataSource =
- ModelMetadataStateUi | interface | export interface ModelMetadataStateUi {
- NewSessionPhase | type | export type NewSessionPhase = "starting" | "waiting";
- PendingApprovalUi | interface | export interface PendingApprovalUi {
- PendingProfileSwitchUi | interface | export interface PendingProfileSwitchUi {
- PendingQuestionsUi | interface | export interface PendingQuestionsUi {
- PermissionOptionUi | interface | export interface PermissionOptionUi {
- PlanBlock | interface | export interface PlanBlock extends BlockBase {
- PlanEntryUi | interface | export interface PlanEntryUi {
- QQ_LEASE_TAKEOVER_ACTION | const | export const QQ_LEASE_TAKEOVER_ACTION = "qq-lease-takeover";
- QQ_LEASE_WAIT_ACTION | const | export const QQ_LEASE_WAIT_ACTION = "qq-lease-wait";
- QR_DATA_URL_PREFIX | const | export const QR_DATA_URL_PREFIX = "data:image/png;base64,";
- QqPendingUserUi | interface | export interface QqPendingUserUi {
- QqSettingsPatch | type | export type QqSettingsPatch = Partial<Omit<QqSettingsUi, "allowedUsers" | "allowedGroups">> & {
- QqSettingsUi | interface | export interface QqSettingsUi {
- QqTaskUi | interface | export interface QqTaskUi {
- QueuedPromptUi | interface | export interface QueuedPromptUi {
- ReportedContextSection | interface | export interface ReportedContextSection {
- SessionSnapshotTail | type | export type SessionSnapshotTail = Omit<SessionState, "blocks">;
- SessionState | interface | export interface SessionState {
- SessionSummaryUi | interface | export interface SessionSummaryUi {
- SessionUsageUi | interface | export interface SessionUsageUi {
- SessionWorkspaceRootsUi | interface | export interface SessionWorkspaceRootsUi {
- SubAgentBlock | interface | export interface SubAgentBlock extends BlockBase {
- SuperDelegatedTaskUi | interface | export interface SuperDelegatedTaskUi {
- SuperProfileModelsUi | interface | export interface SuperProfileModelsUi {
- SuperResidueBranchUi | interface | export interface SuperResidueBranchUi {
- TextBlock | interface | export interface TextBlock extends BlockBase {
- ThinkLevel | type | export type ThinkLevel = "auto" | "fast" | "balanced" | "deep";
- ThinkingModelRuleUi | interface | export interface ThinkingModelRuleUi {
- ThoughtBlock | interface | export interface ThoughtBlock extends BlockBase {
- ToastAction | interface | export interface ToastAction {
- ToolBlock | interface | export interface ToolBlock extends BlockBase {
- ToolDiffUi | interface | export interface ToolDiffUi {
- TurnChangeUi | type | export type TurnChangeUi = Pick<ToolBlock, "toolCallId" | "title" | "status" | "reverted" | "partiallyReverted"> & {
- TurnUsageState | interface | export interface TurnUsageState {
- UiCliLanguage | type | export type UiCliLanguage = "" | "zh-CN" | "en-US";
- UiDensity | type | export type UiDensity = "compact" | "standard" | "comfortable";
- UiFontSize | type | export type UiFontSize = "compact" | "standard" | "large";
- UiOsNotifications | type | export type UiOsNotifications = "off" | "approvals" | "all";
- UiThemeMode | type | export type UiThemeMode = "auto" | "light" | "dark";
- UsageBreakdownUi | interface | export interface UsageBreakdownUi {
- UsageNumberSource | type | export type UsageNumberSource =
- UserBlock | interface | export interface UserBlock extends BlockBase {
- WebviewToHost | type | export type WebviewToHost =
- WorkspaceRootUi | interface | export interface WorkspaceRootUi {
- applyBlockPatch | function | export function applyBlockPatch(
- collectUserPromptTexts | function | export function collectUserPromptTexts(blocks: readonly Block[]): string[] {
- emptySessionUsage | function | export function emptySessionUsage(): SessionUsageUi {
- evictBlockPayloads | function | export function evictBlockPayloads(
- extractCorePrompt | function | export function extractCorePrompt(text: string): string {
- hasAgentAttachmentBlock | function | export function hasAgentAttachmentBlock(text: string): boolean {
- initialSessionState | function | export function initialSessionState(): SessionState {
- isQrDataUrl | function | export function isQrDataUrl(value: string): boolean {
- normalizeUserPromptText | function | export function normalizeUserPromptText(text: string): string {
- payloadChars | function | export function payloadChars(block: Block): number {
- pickQqSettingsUi | function | export function pickQqSettingsUi(
- sanitizeTranscriptBlocks | function | export function sanitizeTranscriptBlocks(blocks: readonly unknown[]): Block[] {
- splitReportedContextSections | function | export function splitReportedContextSections(text: string): ReportedContextSection[] {
- splitSystemPromptSections | function | export function splitSystemPromptSections(text: string): InjectedPromptSection[] {
- validateAuthForm | function | export function validateAuthForm(input: {
- withoutPlanModes | function | export function withoutPlanModes(modes: SessionModeState | null | undefined): SessionModeState | null {

### 显著依赖

- ../src/acp/protocol.js | shared/messages.ts:19
- ./qq-access.js | shared/messages.ts:24
- ./super-agent.js | shared/messages.ts:25
- this prompt is merely a prefix of some other turn | shared/messages.ts:3160

## Invariants

- 静态骨架仅含可验证事实；细节见符号与依赖索引。
- `shared/messages.ts` 的模块 ID 由仓库相对路径确定，行号不参与。

@.iflow/index/symbols.md
@.iflow/index/deps.md
