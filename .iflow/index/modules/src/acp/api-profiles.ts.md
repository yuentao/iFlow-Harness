# 模块 src/acp/api-profiles.ts

- 路径: src/acp/api-profiles.ts
- 符号数: 5

## Responsibility

- 由源文件 `src/acp/api-profiles.ts` 静态提取生成；语义摘要待 LLM 补全。

## Coupled files

- ./auth.js (src/acp/api-profiles.ts:17)
- ./cli-tokens-limit.js (src/acp/api-profiles.ts:19)
- ./models-query.js (src/acp/api-profiles.ts:18)
- node:fs (src/acp/api-profiles.ts:16)

## Contract

### 关键导出

- deleteKernelApiProfile | function | export function deleteKernelApiProfile(name: string, settingsPath?: string): boolean {
- migrateKernelApiProfiles | function | export function migrateKernelApiProfiles(legacy: ProfileMap, settingsPath?: string): string[] {
- readKernelApiProfiles | function | export function readKernelApiProfiles(settingsPath?: string): ProfileMap {
- setKernelActiveProfile | function | export function setKernelActiveProfile(name: string | null, settingsPath?: string): boolean {
- writeKernelApiProfile | function | export function writeKernelApiProfile(

### 显著依赖

- ./auth.js | src/acp/api-profiles.ts:17
- ./cli-tokens-limit.js | src/acp/api-profiles.ts:19
- ./models-query.js | src/acp/api-profiles.ts:18
- node:fs | src/acp/api-profiles.ts:16

## Invariants

- 静态骨架仅含可验证事实；细节见符号与依赖索引。
- `src/acp/api-profiles.ts` 的模块 ID 由仓库相对路径确定，行号不参与。

@.iflow/index/symbols.md
@.iflow/index/deps.md
