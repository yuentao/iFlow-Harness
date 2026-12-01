# 模块 src/memory/files.ts

- 路径: src/memory/files.ts
- 符号数: 14

## Responsibility

- 由源文件 `src/memory/files.ts` 静态提取生成；语义摘要待 LLM 补全。

## Coupled files

- ../../shared/memory-format.js (src/memory/files.ts:6)
- ../acp/models-query.js (src/memory/files.ts:7)
- node:crypto (src/memory/files.ts:1)
- node:fs (src/memory/files.ts:2)
- node:fs/promises (src/memory/files.ts:3)
- node:os (src/memory/files.ts:4)
- node:path (src/memory/files.ts:5)

## Contract

### 关键导出

- DEFAULT_CONTEXT_FILES | const | export const DEFAULT_CONTEXT_FILES = ["AGENTS.md", "IFLOW.md"] as const;
- MEMORY_MARKER | const | export const MEMORY_MARKER = "## iFlow Added Memories";
- ParsedMemoryFact | interface | export interface ParsedMemoryFact {
- appendFact | function | export function appendFact(content: string, fact: string): string {
- deleteFacts | function | export function deleteFacts(content: string, ids: readonly string[]): string {
- displayPathFor | function | export function displayPathFor(
- isWithin | function | export function isWithin(root: string, target: string): boolean {
- memoryHome | function | export function memoryHome(): string {
- parseFacts | function | export function parseFacts(content: string): ParsedMemoryFact[] {
- readIfExists | function | export async function readIfExists(file: string): Promise<string | null> {
- resolveContextFileNames | function | export function resolveContextFileNames(contextFileName?: string | string[] | null): string[] {
- sha256 | function | export function sha256(text: string): string {
- statIfExists | function | export async function statIfExists(file: string): Promise<{ bytes: number; mtimeMs: number } | null> {
- writeAtomic | function | export async function writeAtomic(

### 显著依赖

- ../../shared/memory-format.js | src/memory/files.ts:6
- ../acp/models-query.js | src/memory/files.ts:7
- node:crypto | src/memory/files.ts:1
- node:fs | src/memory/files.ts:2
- node:fs/promises | src/memory/files.ts:3
- node:os | src/memory/files.ts:4
- node:path | src/memory/files.ts:5

## Invariants

- 静态骨架仅含可验证事实；细节见符号与依赖索引。
- `src/memory/files.ts` 的模块 ID 由仓库相对路径确定，行号不参与。

@.iflow/index/symbols.md
@.iflow/index/deps.md
