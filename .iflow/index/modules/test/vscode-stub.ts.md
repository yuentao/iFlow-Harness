# 模块 test/vscode-stub.ts

- 路径: test/vscode-stub.ts
- 符号数: 35

## Responsibility

- 由源文件 `test/vscode-stub.ts` 静态提取生成；语义摘要待 LLM 补全。

## Coupled files

- test/vscode-stub.ts

## Contract

### 关键导出

- CancellationTokenSource | class | export class CancellationTokenSource {
- ColorThemeKind | enum | export enum ColorThemeKind {
- ConfigurationTarget | enum | export enum ConfigurationTarget {
- DiagnosticSeverity | enum | export enum DiagnosticSeverity {
- Disposable | class | export class Disposable {
- FileSystemWatcher | class | export class FileSystemWatcher {
- LogOutputChannel | class | export class LogOutputChannel {
- RelativePattern | const | export const RelativePattern = class {
- StatusBarAlignment | enum | export enum StatusBarAlignment {
- StatusBarItem | class | export class StatusBarItem {
- StubConfigScopeValues | interface | export interface StubConfigScopeValues {
- StubConfigUpdate | interface | export interface StubConfigUpdate {
- StubDiagnostic | interface | export interface StubDiagnostic {
- StubTerminal | interface | export interface StubTerminal {
- ThemeColor | class | export class ThemeColor {
- Uri | class | export class Uri {
- ViewColumn | enum | export enum ViewColumn {
- commands | const | export const commands = {
- enableConfigUpdateRecording | function | export function enableConfigUpdateRecording(): void {
- env | const | export const env = {
- fireWorkspaceFoldersChanged | function | export function fireWorkspaceFoldersChanged(): void {
- getConfigUpdates | function | export function getConfigUpdates(): StubConfigUpdate[] {
- getUnregisteredConfigKeys | function | export function getUnregisteredConfigKeys(): string[] {
- l10n | const | export const l10n = {
- languages | const | export const languages: {
- resetConfigScopeValues | function | export function resetConfigScopeValues(): void {
- resetConfigUpdates | function | export function resetConfigUpdates(): void {
- resetStubTerminals | function | export function resetStubTerminals(): void {
- resetWorkspaceFoldersStub | function | export function resetWorkspaceFoldersStub(): void {
- setConfigOverrides | function | export function setConfigOverrides(values: Record<string, unknown>): void {
- setConfigScopeValues | function | export function setConfigScopeValues(values: Record<string, StubConfigScopeValues>): void {
- setUnregisteredConfigKeys | function | export function setUnregisteredConfigKeys(keys: string[]): void {
- setWorkspaceFolders | function | export function setWorkspaceFolders(
- window | const | export const window = {
- workspace | const | export const workspace = {

### 显著依赖

- (none)

## Invariants

- 静态骨架仅含可验证事实；细节见符号与依赖索引。
- `test/vscode-stub.ts` 的模块 ID 由仓库相对路径确定，行号不参与。

@.iflow/index/symbols.md
@.iflow/index/deps.md
