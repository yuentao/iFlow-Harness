# 模块 src/memory/service.ts

- 路径: src/memory/service.ts
- 符号数: 6

## Responsibility

- 由源文件 `src/memory/service.ts` 静态提取生成；语义摘要待 LLM 补全。

## Coupled files

- ../../shared/memory-format.js (src/memory/service.ts:20)
- ../../shared/messages.js (src/memory/service.ts:14)
- ../../shared/session-state.js (src/memory/service.ts:15)
- ./backup.js (src/memory/service.ts:21)
- ./discovery.js (src/memory/service.ts:22)
- ./extract.js (src/memory/service.ts:23)
- ./files.js (src/memory/service.ts:36)
- ./knowledge.js (src/memory/service.ts:54)
- node:fs/promises (src/memory/service.ts:1)
- node:path (src/memory/service.ts:2)
- vscode (src/memory/service.ts:3)

## Contract

### 关键导出

- ArchiveFactsResult | interface | export interface ArchiveFactsResult {
- MemoryConflictError | class | export class MemoryConflictError extends Error {
- MemoryService | class | export class MemoryService {
- MemoryServiceOptions | interface | export interface MemoryServiceOptions {
- MemoryWriteResult | interface | export interface MemoryWriteResult {
- RewriteFactsResult | interface | export interface RewriteFactsResult {

### 显著依赖

- ../../shared/memory-format.js | src/memory/service.ts:20
- ../../shared/messages.js | src/memory/service.ts:14
- ../../shared/session-state.js | src/memory/service.ts:15
- ./backup.js | src/memory/service.ts:21
- ./discovery.js | src/memory/service.ts:22
- ./extract.js | src/memory/service.ts:23
- ./files.js | src/memory/service.ts:36
- ./knowledge.js | src/memory/service.ts:54
- node:fs/promises | src/memory/service.ts:1
- node:path | src/memory/service.ts:2
- vscode | src/memory/service.ts:3

## Invariants

- 静态骨架仅含可验证事实；细节见符号与依赖索引。
- `src/memory/service.ts` 的模块 ID 由仓库相对路径确定，行号不参与。

@.iflow/index/symbols.md
@.iflow/index/deps.md
