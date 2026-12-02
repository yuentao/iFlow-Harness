# Module src/acp/models-query.ts

- Path: src/acp/models-query.ts
- Symbol count: 27

## Responsibility

- Statically extracted from source file `src/acp/models-query.ts`; semantic summary pending LLM enrichment.

## Coupled files

- ../../shared/messages.js (src/acp/models-query.ts:9)
- ../../shared/url.js (src/acp/models-query.ts:8)
- ./jsonrpc.js (src/acp/models-query.ts:7)
- node:fs (src/acp/models-query.ts:1)
- node:fs/promises (src/acp/models-query.ts:2)
- node:http (src/acp/models-query.ts:5)
- node:https (src/acp/models-query.ts:6)
- node:os (src/acp/models-query.ts:3)
- node:path (src/acp/models-query.ts:4)

## Contract

### Key Exports

- ATOMIC_REPLACE_RETRY_DELAYS_MS | const | export const ATOMIC_REPLACE_RETRY_DELAYS_MS: readonly number[] = [20, 60, 150, 300, 600];
- ActiveEndpoint | interface | export interface ActiveEndpoint {
- CliSettingsShape | interface | export interface CliSettingsShape {
- ThinkingRuleEntry | interface | export interface ThinkingRuleEntry {
- acpSessionFilePath | function | export function acpSessionFilePath(sessionId: string): string {
- applyThinkingRules | function | export function applyThinkingRules(incoming: ThinkingRuleEntry[], file = thinkingRulesFilePath()): {
- isRetryableReplaceError | function | export function isRetryableReplaceError(error: unknown): boolean {
- mcpScopeOf | function | export function mcpScopeOf(
- mergeThinkingRulesIntoFile | function | export function mergeThinkingRulesIntoFile(
- normalizeModelsUrl | function | export function normalizeModelsUrl(baseUrl: string): string {
- oauthCredsFilePath | function | export function oauthCredsFilePath(): string {
- parseModelsResponse | function | export function parseModelsResponse(payload: unknown): string[] {
- projectSettingsFilePath | function | export function projectSettingsFilePath(cwd: string): string {
- projectSettingsFor | function | export function projectSettingsFor(cwd: string | null): string | null {
- queryModelIds | function | export async function queryModelIds(endpoint: ActiveEndpoint, timeoutMs = 10_000): Promise<string[]> {
- readActiveEndpoint | function | export function readActiveEndpoint(settingsPath?: string): ActiveEndpoint | null {
- readCliSettings | function | export function readCliSettings(settingsPath?: string): CliSettingsShape | null {
- readMcpServers | function | export function readMcpServers(file: string | null): Record<string, unknown> | null {
- renameWithRetry | function | export async function renameWithRetry(
- renameWithRetrySync | function | export function renameWithRetrySync(
- resolveActiveProfileName | function | export function resolveActiveProfileName(
- retireStaleOAuthCreds | function | export function retireStaleOAuthCreds(now = Date.now(), file = oauthCredsFilePath()): string | null {
- sanitizeThinkingRules | function | export function sanitizeThinkingRules(raw: unknown): ThinkingRuleEntry[] {
- settingsFilePath | function | export function settingsFilePath(): string {
- thinkingForModelRules | function | export function thinkingForModelRules(model: string, rules: ThinkingRuleEntry[]): boolean | undefined {
- thinkingRulesFilePath | function | export function thinkingRulesFilePath(): string {
- updateCliSettings | function | export function updateCliSettings(

### Notable Dependencies

- ../../shared/messages.js | src/acp/models-query.ts:9
- ../../shared/url.js | src/acp/models-query.ts:8
- ./jsonrpc.js | src/acp/models-query.ts:7
- node:fs | src/acp/models-query.ts:1
- node:fs/promises | src/acp/models-query.ts:2
- node:http | src/acp/models-query.ts:5
- node:https | src/acp/models-query.ts:6
- node:os | src/acp/models-query.ts:3
- node:path | src/acp/models-query.ts:4

## Invariants

- Static skeleton contains only verifiable facts; see the symbol and dependency indexes for details.
- Module ID for `src/acp/models-query.ts` is derived from the repo-relative path; line numbers are not considered.

`../../../symbols.md`
`../../../deps.md`
