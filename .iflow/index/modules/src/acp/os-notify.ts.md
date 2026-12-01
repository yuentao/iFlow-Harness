# 模块 src/acp/os-notify.ts

- 路径: src/acp/os-notify.ts
- 符号数: 10

## Responsibility

- 由源文件 `src/acp/os-notify.ts` 静态提取生成；语义摘要待 LLM 补全。

## Coupled files

- node:child_process (src/acp/os-notify.ts:34)
- node:fs (src/acp/os-notify.ts:33)
- node:path (src/acp/os-notify.ts:35)

## Contract

### 关键导出

- MAX_NOTIFY_CHARS | const | export const MAX_NOTIFY_CHARS = 180;
- OS_NOTIFY_OPEN_URI | const | export const OS_NOTIFY_OPEN_URI = "vscode://yuentao.iflow-harness/openPanel";
- buildOsascriptNotificationScript | function | export function buildOsascriptNotificationScript(title: string, message: string): string {
- buildSnoreToastArgs | function | export function buildSnoreToastArgs(title: string, message: string, icon?: string): string[] {
- buildTerminalNotifierArgs | function | export function buildTerminalNotifierArgs(title: string, message: string, openUrl = OS_NOTIFY_OPEN_URI): string[] {
- darwinTerminalNotifierPath | function | export function darwinTerminalNotifierPath(extensionPath: string): string {
- runQuiet | function | export function runQuiet(exe: string, args: string[]): Promise<number> {
- sanitizeNotifyText | function | export function sanitizeNotifyText(text: string): string {
- sendOsNotification | function | export async function sendOsNotification(extensionPath: string, rawTitle: string, rawMessage: string): Promise<boolea...
- windowsSnoreToastPath | function | export function windowsSnoreToastPath(extensionPath: string): string {

### 显著依赖

- node:child_process | src/acp/os-notify.ts:34
- node:fs | src/acp/os-notify.ts:33
- node:path | src/acp/os-notify.ts:35

## Invariants

- 静态骨架仅含可验证事实；细节见符号与依赖索引。
- `src/acp/os-notify.ts` 的模块 ID 由仓库相对路径确定，行号不参与。

@.iflow/index/symbols.md
@.iflow/index/deps.md
