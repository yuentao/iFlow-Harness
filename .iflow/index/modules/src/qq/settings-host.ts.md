# 模块 src/qq/settings-host.ts

- 路径: src/qq/settings-host.ts
- 符号数: 14

## Responsibility

- 由源文件 `src/qq/settings-host.ts` 静态提取生成；语义摘要待 LLM 补全。

## Coupled files

- ../../shared/messages.js (src/qq/settings-host.ts:43)
- ../../shared/qq-access.js (src/qq/settings-host.ts:48)
- ./config.js (src/qq/settings-host.ts:49)
- node:crypto (src/qq/settings-host.ts:37)
- vscode (src/qq/settings-host.ts:38)

## Contract

### 关键导出

- QQ_SETTING_KEYS | const | export const QQ_SETTING_KEYS = [
- QqSecretStorageLike | interface | export interface QqSecretStorageLike {
- QqSettingKey | type | export type QqSettingKey = (typeof QQ_SETTING_KEYS)[number];
- QqSettingScopes | interface | export interface QqSettingScopes {
- QqSettingsIo | interface | export interface QqSettingsIo {
- QqSettingsPatchResult | interface | export interface QqSettingsPatchResult {
- applyQqSettingsPatch | function | export async function applyQqSettingsPatch(
- createShadowedOverrideNotice | function | export function createShadowedOverrideNotice(
- createVscodeQqSettingsIo | function | export function createVscodeQqSettingsIo(secrets: QqSecretStorageLike): QqSettingsIo {
- ensureBridgeSecrets | function | export async function ensureBridgeSecrets(
- findShadowedWorkspaceKeys | function | export function findShadowedWorkspaceKeys(io: QqSettingsIo): string[] {
- pickQqSettingValue | function | export function pickQqSettingValue(scopes: QqSettingScopes | undefined): unknown {
- readEffectiveQqSettings | function | export function readEffectiveQqSettings(io: QqSettingsIo): Record<string, unknown> {
- readQqSettings | function | export async function readQqSettings(io: QqSettingsIo): Promise<QqSettingsUi> {

### 显著依赖

- ../../shared/messages.js | src/qq/settings-host.ts:43
- ../../shared/qq-access.js | src/qq/settings-host.ts:48
- ./config.js | src/qq/settings-host.ts:49
- node:crypto | src/qq/settings-host.ts:37
- vscode | src/qq/settings-host.ts:38

## Invariants

- 静态骨架仅含可验证事实；细节见符号与依赖索引。
- `src/qq/settings-host.ts` 的模块 ID 由仓库相对路径确定，行号不参与。

@.iflow/index/symbols.md
@.iflow/index/deps.md
