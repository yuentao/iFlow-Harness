# 模块 shared/mcp-catalog.ts

- 路径: shared/mcp-catalog.ts
- 符号数: 5

## Responsibility

- 由源文件 `shared/mcp-catalog.ts` 静态提取生成；语义摘要待 LLM 补全。

## Coupled files

- shared/mcp-catalog.ts

## Contract

### 关键导出

- MCP_CATALOG | const | export const MCP_CATALOG: readonly McpCatalogEntry[] = [
- McpCatalogEntry | interface | export interface McpCatalogEntry {
- McpCatalogField | interface | export interface McpCatalogField {
- buildCatalogConfig | function | export function buildCatalogConfig(
- catalogFieldLabel | function | export function catalogFieldLabel(entry: McpCatalogEntry, key: string): string {

### 显著依赖

- (none)

## Invariants

- 静态骨架仅含可验证事实；细节见符号与依赖索引。
- `shared/mcp-catalog.ts` 的模块 ID 由仓库相对路径确定，行号不参与。

@.iflow/index/symbols.md
@.iflow/index/deps.md
