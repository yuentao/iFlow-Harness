# 模块 src/panel/panel.ts

- 路径: src/panel/panel.ts
- 符号数: 16

## Responsibility

- 由源文件 `src/panel/panel.ts` 静态提取生成；语义摘要待 LLM 补全。

## Coupled files

- ../../prompts/index.js (src/panel/panel.ts:81)
- ../../shared/asset-gen.js (src/panel/panel.ts:75)
- ../../shared/checkpoints.js (src/panel/panel.ts:90)
- ../../shared/command-preexec.js (src/panel/panel.ts:82)
- ../../shared/context-source.js (src/panel/panel.ts:131)
- ../../shared/context-window.js (src/panel/panel.ts:178)
- ../../shared/export.js (src/panel/panel.ts:193)
- ../../shared/memory-curate.js (src/panel/panel.ts:175)
- ../../shared/messages.js (src/panel/panel.ts:45)
- ../../shared/model-metadata.js (src/panel/panel.ts:210)
- ../../shared/notifications.js (src/panel/panel.ts:191)
- ../../shared/panel-constants.js (src/panel/panel.ts:72)
- ../../shared/queue.js (src/panel/panel.ts:89)
- ../../shared/session-state.js (src/panel/panel.ts:132)
- ../../shared/skills.js (src/panel/panel.ts:155)
- ../../shared/super-agent.js (src/panel/panel.ts:113)
- ../../shared/super-profile.js (src/panel/panel.ts:74)
- ../../shared/super-workspace.js (src/panel/panel.ts:114)
- ../../shared/swallow.js (src/panel/panel.ts:73)
- ../../shared/turn-changes.js (src/panel/panel.ts:83)
- ../../shared/turn-followup.js (src/panel/panel.ts:201)
- ../acp/api-profiles.js (src/panel/panel.ts:27)
- ../acp/auth.js (src/panel/panel.ts:37)
- ../acp/cli-locator.js (src/panel/panel.ts:24)
- ../acp/cli-tokens-limit.js (src/panel/panel.ts:28)
- ../acp/client.js (src/panel/panel.ts:15)
- ../acp/internal-completion.js (src/panel/panel.ts:39)
- ../acp/jsonrpc.js (src/panel/panel.ts:23)
- ../acp/mcp-broker.js (src/panel/panel.ts:26)
- ../acp/models-query.js (src/panel/panel.ts:25)
- ../acp/os-notify.js (src/panel/panel.ts:192)
- ../acp/protocol.js (src/panel/panel.ts:60)
- ../acp/web-search.js (src/panel/panel.ts:211)
- ../assets/service.js (src/panel/panel.ts:153)
- ../memory/curate-llm.js (src/panel/panel.ts:173)
- ../memory/discovery.js (src/panel/panel.ts:174)
- ../memory/files.js (src/panel/panel.ts:156)
- ../memory/init-index.js (src/panel/panel.ts:44)
- ../memory/knowledge.js (src/panel/panel.ts:176)
- ../memory/maintenance-scheduler.js (src/panel/panel.ts:165)
- ../memory/maintenance.js (src/panel/panel.ts:164)
- ../memory/service.js (src/panel/panel.ts:152)
- ../qq/settings-host.js (src/panel/panel.ts:221)
- ../skills/service.js (src/panel/panel.ts:154)
- ./attachments.js (src/panel/panel.ts:177)
- ./checkpoint-service.js (src/panel/panel.ts:98)
- ./context-window-overrides.js (src/panel/panel.ts:183)
- ./panel-routes.js (src/panel/panel.ts:100)
- ./qq-host.js (src/panel/panel.ts:217)
- ./qqbot-host.js (src/panel/panel.ts:222)
- ./session-persistence.js (src/panel/panel.ts:97)
- ./session-restore.js (src/panel/panel.ts:99)
- ./settings-write-service.js (src/panel/panel.ts:95)
- ./status-presenter.js (src/panel/panel.ts:92)
- ./store.js (src/panel/panel.ts:150)
- ./super-agent-host.js (src/panel/panel.ts:101)
- ./super-store.js (src/panel/panel.ts:119)
- ./terminal.js (src/panel/panel.ts:151)
- ./tool-diff-service.js (src/panel/panel.ts:91)
- ./usage-provenance-service.js (src/panel/panel.ts:96)
- ./wire-log.js (src/panel/panel.ts:212)
- ./workspace-roots-service.js (src/panel/panel.ts:94)
- ./workspace-roots.js (src/panel/panel.ts:93)
- node:child_process (src/panel/panel.ts:10)
- node:fs (src/panel/panel.ts:13)
- node:fs/promises (src/panel/panel.ts:14)
- node:http (src/panel/panel.ts:11)
- node:https (src/panel/panel.ts:12)
- node:os (src/panel/panel.ts:7)
- node:path (src/panel/panel.ts:8)
- node:util (src/panel/panel.ts:9)
- vscode (src/panel/panel.ts:6)

## Contract

### 关键导出

- ChatPanel | class | export class ChatPanel implements vscode.Disposable {
- DisposedError | class | export class DisposedError extends Error {
- MAIN_SESSION_ALLOWED_TOOLS | const | export const MAIN_SESSION_ALLOWED_TOOLS = [
- MAIN_SESSION_DISALLOWED_TOOLS | const | export const MAIN_SESSION_DISALLOWED_TOOLS = [
- MAIN_SESSION_MODE | const | export const MAIN_SESSION_MODE = "smart";
- MEMORY_MAINTENANCE_LOCK_KEY | const | export const MEMORY_MAINTENANCE_LOCK_KEY = "iflow.memoryMaintenance.lock";
- MEMORY_MAINTENANCE_LOCK_TTL_MS | const | export const MEMORY_MAINTENANCE_LOCK_TTL_MS = 30 * 60_000;
- MemoryMaintenanceDepsOptions | interface | export interface MemoryMaintenanceDepsOptions {
- MemoryMaintenanceIdleInput | interface | export interface MemoryMaintenanceIdleInput {
- MemoryMaintenanceLock | interface | export interface MemoryMaintenanceLock {
- PanelServices | interface | export interface PanelServices {
- buildMemoryMaintenanceDeps | function | export function buildMemoryMaintenanceDeps(options: MemoryMaintenanceDepsOptions): MaintenanceDeps {
- createMemoryMaintenanceLock | function | export function createMemoryMaintenanceLock(
- isMemoryMaintenanceIdle | function | export function isMemoryMaintenanceIdle(input: MemoryMaintenanceIdleInput): boolean {
- mainSessionSettings | function | export function mainSessionSettings(addDirs?: readonly string[] | null): SessionSettings {
- stripFileMentions | function | export function stripFileMentions(text: string): string {

### 显著依赖

- ../../prompts/index.js | src/panel/panel.ts:81
- ../../shared/asset-gen.js | src/panel/panel.ts:75
- ../../shared/checkpoints.js | src/panel/panel.ts:90
- ../../shared/command-preexec.js | src/panel/panel.ts:82
- ../../shared/context-source.js | src/panel/panel.ts:131
- ../../shared/context-window.js | src/panel/panel.ts:178
- ../../shared/export.js | src/panel/panel.ts:193
- ../../shared/memory-curate.js | src/panel/panel.ts:175
- ../../shared/messages.js | src/panel/panel.ts:45
- ../../shared/model-metadata.js | src/panel/panel.ts:210
- ../../shared/notifications.js | src/panel/panel.ts:191
- ../../shared/panel-constants.js | src/panel/panel.ts:72
- ../../shared/queue.js | src/panel/panel.ts:89
- ../../shared/session-state.js | src/panel/panel.ts:132
- ../../shared/skills.js | src/panel/panel.ts:155
- ../../shared/super-agent.js | src/panel/panel.ts:113
- ../../shared/super-profile.js | src/panel/panel.ts:74
- ../../shared/super-workspace.js | src/panel/panel.ts:114
- ../../shared/swallow.js | src/panel/panel.ts:73
- ../../shared/turn-changes.js | src/panel/panel.ts:83
- ../../shared/turn-followup.js | src/panel/panel.ts:201
- ../acp/api-profiles.js | src/panel/panel.ts:27
- ../acp/auth.js | src/panel/panel.ts:37
- ../acp/cli-locator.js | src/panel/panel.ts:24
- ../acp/cli-tokens-limit.js | src/panel/panel.ts:28
- ../acp/client.js | src/panel/panel.ts:15
- ../acp/internal-completion.js | src/panel/panel.ts:39
- ../acp/jsonrpc.js | src/panel/panel.ts:23
- ../acp/mcp-broker.js | src/panel/panel.ts:26
- ../acp/models-query.js | src/panel/panel.ts:25
- ../acp/os-notify.js | src/panel/panel.ts:192
- ../acp/protocol.js | src/panel/panel.ts:60
- ../acp/web-search.js | src/panel/panel.ts:211
- ../assets/service.js | src/panel/panel.ts:153
- ../memory/curate-llm.js | src/panel/panel.ts:173
- ../memory/discovery.js | src/panel/panel.ts:174
- ../memory/files.js | src/panel/panel.ts:156
- ../memory/init-index.js | src/panel/panel.ts:44
- ../memory/knowledge.js | src/panel/panel.ts:176
- ../memory/maintenance-scheduler.js | src/panel/panel.ts:165
- ../memory/maintenance.js | src/panel/panel.ts:164
- ../memory/service.js | src/panel/panel.ts:152
- ../qq/settings-host.js | src/panel/panel.ts:221
- ../skills/service.js | src/panel/panel.ts:154
- ./attachments.js | src/panel/panel.ts:177
- ./checkpoint-service.js | src/panel/panel.ts:98
- ./context-window-overrides.js | src/panel/panel.ts:183
- ./panel-routes.js | src/panel/panel.ts:100
- ./qq-host.js | src/panel/panel.ts:217
- ./qqbot-host.js | src/panel/panel.ts:222
- ./session-persistence.js | src/panel/panel.ts:97
- ./session-restore.js | src/panel/panel.ts:99
- ./settings-write-service.js | src/panel/panel.ts:95
- ./status-presenter.js | src/panel/panel.ts:92
- ./store.js | src/panel/panel.ts:150
- ./super-agent-host.js | src/panel/panel.ts:101
- ./super-store.js | src/panel/panel.ts:119
- ./terminal.js | src/panel/panel.ts:151
- ./tool-diff-service.js | src/panel/panel.ts:91
- ./usage-provenance-service.js | src/panel/panel.ts:96
- ./wire-log.js | src/panel/panel.ts:212
- ./workspace-roots-service.js | src/panel/panel.ts:94
- ./workspace-roots.js | src/panel/panel.ts:93
- node:child_process | src/panel/panel.ts:10
- node:fs | src/panel/panel.ts:13
- node:fs/promises | src/panel/panel.ts:14
- node:http | src/panel/panel.ts:11
- node:https | src/panel/panel.ts:12
- node:os | src/panel/panel.ts:7
- node:path | src/panel/panel.ts:8
- node:util | src/panel/panel.ts:9
- vscode | src/panel/panel.ts:6

## Invariants

- 静态骨架仅含可验证事实；细节见符号与依赖索引。
- `src/panel/panel.ts` 的模块 ID 由仓库相对路径确定，行号不参与。

@.iflow/index/symbols.md
@.iflow/index/deps.md
