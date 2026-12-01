# 模块 src/memory/discovery.ts

- 路径: src/memory/discovery.ts
- 符号数: 3

## Responsibility

- 由源文件 `src/memory/discovery.ts` 静态提取生成；语义摘要待 LLM 补全。

## Coupled files

- ../../shared/messages.js (src/memory/discovery.ts:3)
- ./files.js (src/memory/discovery.ts:9)
- node:fs/promises (src/memory/discovery.ts:1)
- node:path (src/memory/discovery.ts:2)

## Contract

### 关键导出

- DiscoveredMemoryFile | interface | export interface DiscoveredMemoryFile {
- MemoryDiscoveryOptions | interface | export interface MemoryDiscoveryOptions {
- discoverMemoryFiles | function | export async function discoverMemoryFiles(options: MemoryDiscoveryOptions): Promise<DiscoveredMemoryFile[]> {

### 显著依赖

- ../../shared/messages.js | src/memory/discovery.ts:3
- ./files.js | src/memory/discovery.ts:9
- node:fs/promises | src/memory/discovery.ts:1
- node:path | src/memory/discovery.ts:2

## Invariants

- 静态骨架仅含可验证事实；细节见符号与依赖索引。
- `src/memory/discovery.ts` 的模块 ID 由仓库相对路径确定，行号不参与。

@.iflow/index/symbols.md
@.iflow/index/deps.md
