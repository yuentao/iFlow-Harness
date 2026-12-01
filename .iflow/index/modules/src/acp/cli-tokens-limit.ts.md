# 模块 src/acp/cli-tokens-limit.ts

- 路径: src/acp/cli-tokens-limit.ts
- 符号数: 14

## Responsibility

- 由源文件 `src/acp/cli-tokens-limit.ts` 静态提取生成；语义摘要待 LLM 补全。

## Coupled files

- ../../shared/context-window.js (src/acp/cli-tokens-limit.ts:69)
- ./models-query.js (src/acp/cli-tokens-limit.ts:63)
- node:fs (src/acp/cli-tokens-limit.ts:62)

## Contract

### 关键导出

- CliTokensLimitResolution | interface | export interface CliTokensLimitResolution {
- CliTokensLimitSource | type | export type CliTokensLimitSource = ContextWindowAuthoritySource;
- KernelTokensLimits | interface | export interface KernelTokensLimits {
- ResolveCliTokensLimitOptions | interface | export interface ResolveCliTokensLimitOptions extends TokensLimitLookupKeyOptions {
- SuperTokensLimitOptions | interface | export interface SuperTokensLimitOptions {
- TokensLimitLookupKeyOptions | interface | export interface TokensLimitLookupKeyOptions {
- cliTokensLimitEnv | function | export function cliTokensLimitEnv(effective: number | undefined): { IFLOW_TOKENS_LIMIT?: string } {
- invalidateKernelTokensLimitsCache | function | export function invalidateKernelTokensLimitsCache(): void {
- readKernelTokensLimits | function | export function readKernelTokensLimits(settingsPath?: string): KernelTokensLimits {
- resolveCliTokensLimit | function | export function resolveCliTokensLimit(
- resolveSuperCliTokensLimit | function | export function resolveSuperCliTokensLimit(
- resolveTokensLimitLookupKey | function | export function resolveTokensLimitLookupKey(
- superTokensLimitEnv | function | export function superTokensLimitEnv(
- tokensLimitEnvFromSettings | function | export function tokensLimitEnvFromSettings(

### 显著依赖

- ../../shared/context-window.js | src/acp/cli-tokens-limit.ts:69
- ./models-query.js | src/acp/cli-tokens-limit.ts:63
- node:fs | src/acp/cli-tokens-limit.ts:62

## Invariants

- 静态骨架仅含可验证事实；细节见符号与依赖索引。
- `src/acp/cli-tokens-limit.ts` 的模块 ID 由仓库相对路径确定，行号不参与。

@.iflow/index/symbols.md
@.iflow/index/deps.md
