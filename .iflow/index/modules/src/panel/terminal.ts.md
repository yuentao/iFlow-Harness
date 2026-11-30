# 模块 src/panel/terminal.ts

- 路径: src/panel/terminal.ts
- 符号数: 12

## Responsibility

- 由源文件 `src/panel/terminal.ts` 静态提取生成；语义摘要待 LLM 补全。

## Coupled files

- vscode (src/panel/terminal.ts:22)

## Contract

### 关键导出

- ShellExecutionEventSource | interface | export interface ShellExecutionEventSource {
- ShellExecutionLike | interface | export interface ShellExecutionLike {
- TERMINAL_OUTPUT_MAX_CHARS | const | export const TERMINAL_OUTPUT_MAX_CHARS = 65_536;
- TERMINAL_RECORD_MAX | const | export const TERMINAL_RECORD_MAX = 20;
- TerminalCommandRecord | interface | export interface TerminalCommandRecord {
- TerminalRecorder | class | export class TerminalRecorder {
- disposeTerminalRecorderForTests | function | export function disposeTerminalRecorderForTests(): void {
- disposeTerminalRecording | function | export function disposeTerminalRecording(): void {
- getTerminalRecorder | function | export function getTerminalRecorder(): TerminalRecorder {
- openInTerminal | function | export function openInTerminal(command: string, cwd: string | undefined, execute: boolean): void {
- resetManagedTerminalForTests | function | export function resetManagedTerminalForTests(): void {
- resetTerminalRecorderForTests | function | export function resetTerminalRecorderForTests(): void {

### 显著依赖

- vscode | src/panel/terminal.ts:22

## Invariants

- 静态骨架仅含可验证事实；细节见符号与依赖索引。
- `src/panel/terminal.ts` 的模块 ID 由仓库相对路径确定，行号不参与。

@.iflow/index/symbols.md
@.iflow/index/deps.md
