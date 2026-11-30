# 模块 src/acp/cli-locator.ts

- 路径: src/acp/cli-locator.ts
- 符号数: 13

## Responsibility

- 由源文件 `src/acp/cli-locator.ts` 静态提取生成；语义摘要待 LLM 补全。

## Coupled files

- node:child_process (src/acp/cli-locator.ts:1)
- node:fs (src/acp/cli-locator.ts:10)
- node:fs/promises (src/acp/cli-locator.ts:11)
- node:os (src/acp/cli-locator.ts:12)
- node:path (src/acp/cli-locator.ts:13)
- node:util (src/acp/cli-locator.ts:2)

## Contract

### 关键导出

- BuildAcpCommandOptions | interface | export interface BuildAcpCommandOptions {
- IflowCommand | interface | export interface IflowCommand {
- LocatorPaths | interface | export interface LocatorPaths {
- LocatorPersistence | interface | export interface LocatorPersistence {
- MCP_SERVER_ALLOWLIST_FLAG | const | export const MCP_SERVER_ALLOWLIST_FLAG = "--allowed-mcp-server-names";
- MCP_SERVER_ALLOWLIST_SENTINEL | const | export const MCP_SERVER_ALLOWLIST_SENTINEL = "__iflow_harness_no_mcp__";
- buildAcpCommand | function | export function buildAcpCommand(
- concealNodeExecutable | function | export function concealNodeExecutable(nodePath: string, storageDir: string): Promise<string> {
- configureLocatorPersistence | function | export function configureLocatorPersistence(p: LocatorPersistence | null): void {
- ensureIflowDefaultConfigs | function | export function ensureIflowDefaultConfigs(defaultsDir: string): string[] {
- ensureVendorBinariesExecutable | function | export function ensureVendorBinariesExecutable(vendorDir: string): void {
- locateNodeExecutable | function | export async function locateNodeExecutable(): Promise<string | null> {
- resolveVendoredEntry | function | export function resolveVendoredEntry(extensionPath: string): string {

### 显著依赖

- node:child_process | src/acp/cli-locator.ts:1
- node:fs | src/acp/cli-locator.ts:10
- node:fs/promises | src/acp/cli-locator.ts:11
- node:os | src/acp/cli-locator.ts:12
- node:path | src/acp/cli-locator.ts:13
- node:util | src/acp/cli-locator.ts:2

## Invariants

- 静态骨架仅含可验证事实；细节见符号与依赖索引。
- `src/acp/cli-locator.ts` 的模块 ID 由仓库相对路径确定，行号不参与。

@.iflow/index/symbols.md
@.iflow/index/deps.md
