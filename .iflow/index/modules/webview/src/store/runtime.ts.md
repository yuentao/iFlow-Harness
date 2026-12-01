# 模块 webview/src/store/runtime.ts

- 路径: webview/src/store/runtime.ts
- 符号数: 10

## Responsibility

- 由源文件 `webview/src/store/runtime.ts` 静态提取生成；语义摘要待 LLM 补全。

## Coupled files

- ../../../shared/messages (webview/src/store/runtime.ts:1)

## Contract

### 关键导出

- DEFAULT_HOST_SETTINGS | const | export const DEFAULT_HOST_SETTINGS: HostSettingsUi = {
- LOCAL_TOAST_MS | const | export const LOCAL_TOAST_MS = 4000;
- PENDING_TIMEOUT_MS | const | export const PENDING_TIMEOUT_MS = 10_000;
- RESYNC_THROTTLE_MS | const | export const RESYNC_THROTTLE_MS = 1_000;
- SEND_DEBOUNCE_MS | const | export const SEND_DEBOUNCE_MS = 400;
- applyUiScale | function | export function applyUiScale(fontSize: UiFontSize, density: UiDensity): void {
- playCue | function | export function playCue(kind: "done" | "error" | "child"): void {
- rt | const | export const rt = {
- superProfilePointerCleared | function | export function superProfilePointerCleared(
- unlockAudio | function | export function unlockAudio(): void {

### 显著依赖

- ../../../shared/messages | webview/src/store/runtime.ts:1

## Invariants

- 静态骨架仅含可验证事实；细节见符号与依赖索引。
- `webview/src/store/runtime.ts` 的模块 ID 由仓库相对路径确定，行号不参与。

@.iflow/index/symbols.md
@.iflow/index/deps.md
