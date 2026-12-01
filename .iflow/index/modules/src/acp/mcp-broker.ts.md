# 模块 src/acp/mcp-broker.ts

- 路径: src/acp/mcp-broker.ts
- 符号数: 9

## Responsibility

- 由源文件 `src/acp/mcp-broker.ts` 静态提取生成；语义摘要待 LLM 补全。

## Coupled files

- ./protocol.js (src/acp/mcp-broker.ts:67)
- node:child_process (src/acp/mcp-broker.ts:60)
- node:crypto (src/acp/mcp-broker.ts:61)
- node:fs (src/acp/mcp-broker.ts:62)
- node:http (src/acp/mcp-broker.ts:63)
- node:https (src/acp/mcp-broker.ts:64)
- node:path (src/acp/mcp-broker.ts:65)
- ws (src/acp/mcp-broker.ts:66)

## Contract

### 关键导出

- MCP_BROKER_TOKEN_HEADER | const | export const MCP_BROKER_TOKEN_HEADER = "x-iflow-mcp-broker";
- McpBroker | class | export class McpBroker {
- McpBrokerOptions | interface | export interface McpBrokerOptions {
- McpBrokerServerConfig | interface | export interface McpBrokerServerConfig {
- McpBrokerStatus | interface | export interface McpBrokerStatus {
- McpUpstreamReply | type | export type McpUpstreamReply =
- McpUpstreamRequest | interface | export interface McpUpstreamRequest {
- buildStdioSpawn | function | export function buildStdioSpawn(command: string, args: string[]): { command: string; args: string[] } {
- normalizeBrokerServers | function | export function normalizeBrokerServers(input: Record<string, unknown> | null | undefined): {

### 显著依赖

- ./protocol.js | src/acp/mcp-broker.ts:67
- node:child_process | src/acp/mcp-broker.ts:60
- node:crypto | src/acp/mcp-broker.ts:61
- node:fs | src/acp/mcp-broker.ts:62
- node:http | src/acp/mcp-broker.ts:63
- node:https | src/acp/mcp-broker.ts:64
- node:path | src/acp/mcp-broker.ts:65
- ws | src/acp/mcp-broker.ts:66

## Invariants

- 静态骨架仅含可验证事实；细节见符号与依赖索引。
- `src/acp/mcp-broker.ts` 的模块 ID 由仓库相对路径确定，行号不参与。

@.iflow/index/symbols.md
@.iflow/index/deps.md
