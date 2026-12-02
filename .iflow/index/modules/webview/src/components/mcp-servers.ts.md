# 模块 webview/src/components/mcp-servers.ts

- 路径: webview/src/components/mcp-servers.ts
- 符号数: 4

## Responsibility

- 由源文件 `webview/src/components/mcp-servers.ts` 静态提取生成；语义摘要待 LLM 补全。

## Coupled files

- webview/src/components/mcp-servers.ts

## Contract

### 关键导出

- McpEntry | interface | export interface McpEntry { name: string; json: string }
- entriesToServers | function | export function entriesToServers(entries: McpEntry[]): Record<string, unknown> {
- sameMcpServers | function | export function sameMcpServers(a: Record<string, unknown>, b: Record<string, unknown>): boolean {
- serversToEntries | function | export function serversToEntries(servers: Record<string, unknown> | null | undefined): McpEntry[] {

### 显著依赖

- (none)

## Invariants

- 静态骨架仅含可验证事实；细节见符号与依赖索引。
- `webview/src/components/mcp-servers.ts` 的模块 ID 由仓库相对路径确定，行号不参与。

`../../../../symbols.md`
`../../../../deps.md`
