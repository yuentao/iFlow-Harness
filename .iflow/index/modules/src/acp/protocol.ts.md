# 模块 src/acp/protocol.ts

- 路径: src/acp/protocol.ts
- 符号数: 54

## Responsibility

- 由源文件 `src/acp/protocol.ts` 静态提取生成；语义摘要待 LLM 补全。

## Coupled files

- src/acp/protocol.ts

## Contract

### 关键导出

- AcpMethods | const | export const AcpMethods = {
- AgentCapabilities | interface | export interface AgentCapabilities {
- AgentDefinition | interface | export interface AgentDefinition {
- AgentInfo | interface | export interface AgentInfo {
- AuthMethod | interface | export interface AuthMethod {
- AuthenticateRequest | interface | export interface AuthenticateRequest {
- AuthenticateResponse | interface | export interface AuthenticateResponse {
- ClientCapabilities | interface | export interface ClientCapabilities {
- ContentBlock | type | export type ContentBlock =
- ExitPlanModeRequest | interface | export interface ExitPlanModeRequest {
- ExitPlanModeResponse | interface | export interface ExitPlanModeResponse {
- InitializeRequest | interface | export interface InitializeRequest {
- InitializeResponse | interface | export interface InitializeResponse {
- McpPromptView | interface | export interface McpPromptView {
- McpServer | type | export type McpServer = McpServerStdio | McpServerRemote;
- McpServerEnvVar | interface | export interface McpServerEnvVar {
- McpServerRemote | interface | export interface McpServerRemote {
- McpServerStatusView | interface | export interface McpServerStatusView {
- McpServerStdio | interface | export interface McpServerStdio {
- McpStatusReport | interface | export interface McpStatusReport {
- McpToolView | interface | export interface McpToolView {
- ModelInfo | interface | export interface ModelInfo {
- NewSessionMeta | interface | export interface NewSessionMeta {
- NewSessionRequest | interface | export interface NewSessionRequest {
- NewSessionResponse | interface | export interface NewSessionResponse {
- PermissionOption | interface | export interface PermissionOption {
- PermissionOptionKind | type | export type PermissionOptionKind = "allow_once" | "allow_always" | "reject_once" | "reject_always";
- PlanEntry | interface | export interface PlanEntry {
- PromptCapabilities | interface | export interface PromptCapabilities {
- PromptRequest | interface | export interface PromptRequest {
- PromptResponse | interface | export interface PromptResponse {
- ReadTextFileRequest | interface | export interface ReadTextFileRequest {
- ReadTextFileResponse | interface | export interface ReadTextFileResponse {
- RequestPermissionRequest | interface | export interface RequestPermissionRequest {
- RequestPermissionResponse | type | export type RequestPermissionResponse = {
- SessionMode | interface | export interface SessionMode {
- SessionModeState | interface | export interface SessionModeState {
- SessionNotification | interface | export interface SessionNotification {
- SessionSettings | interface | export interface SessionSettings {
- SessionUpdate | type | export type SessionUpdate =
- SkillInfo | interface | export interface SkillInfo {
- SlashCommand | interface | export interface SlashCommand {
- StopReason | type | export type StopReason = "end_turn" | "max_tokens" | "max_turn_requests" | "refusal" | "cancelled" | string;
- ToolCallBase | interface | export interface ToolCallBase {
- ToolCallStatus | type | export type ToolCallStatus = "pending" | "in_progress" | "completed" | "failed";
- ToolContent | type | export type ToolContent =
- ToolKind | type | export type ToolKind = "read" | "edit" | "delete" | "move" | "search" | "execute" | "think" | "fetch" | "other" | str...
- ToolLocation | interface | export interface ToolLocation {
- TurnUsageReport | interface | export interface TurnUsageReport {
- UserQuestion | interface | export interface UserQuestion {
- UserQuestionOption | interface | export interface UserQuestionOption {
- UserQuestionsRequest | interface | export interface UserQuestionsRequest {
- UserQuestionsResponse | interface | export interface UserQuestionsResponse {
- WriteTextFileRequest | interface | export interface WriteTextFileRequest {

### 显著依赖

- (none)

## Invariants

- 静态骨架仅含可验证事实；细节见符号与依赖索引。
- `src/acp/protocol.ts` 的模块 ID 由仓库相对路径确定，行号不参与。

@.iflow/index/symbols.md
@.iflow/index/deps.md
