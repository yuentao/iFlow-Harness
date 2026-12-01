# 模块 src/memory/knowledge.ts

- 路径: src/memory/knowledge.ts
- 符号数: 23

## Responsibility

- 由源文件 `src/memory/knowledge.ts` 静态提取生成；语义摘要待 LLM 补全。

## Coupled files

- ../../prompts/index.js (src/memory/knowledge.ts:2)
- node:path (src/memory/knowledge.ts:1)

## Contract

### 关键导出

- KNOWLEDGE_DIR | const | export const KNOWLEDGE_DIR = path.join(".iflow", "knowledge");
- KNOWLEDGE_INDEX | const | export const KNOWLEDGE_INDEX = "index.md";
- KnowledgeChange | interface | export interface KnowledgeChange {
- KnowledgeManifest | interface | export interface KnowledgeManifest {
- KnowledgeManifestDoc | interface | export interface KnowledgeManifestDoc {
- KnowledgeSource | interface | export interface KnowledgeSource {
- MANAGED_END | const | export const MANAGED_END = "<!-- iflow-harness:knowledge:end -->";
- MANAGED_START | const | export const MANAGED_START = "<!-- iflow-harness:knowledge:start -->";
- WorkspaceFile | interface | export interface WorkspaceFile {
- WorkspaceScan | interface | export interface WorkspaceScan {
- buildChangedKeyExcerpts | function | export async function buildChangedKeyExcerpts(
- buildIncrementalKnowledgePrompt | function | export function buildIncrementalKnowledgePrompt(
- buildKnowledgePrompt | function | export function buildKnowledgePrompt(digest: string): string {
- buildKnowledgeSources | function | export function buildKnowledgeSources(files: readonly WorkspaceFile[]): KnowledgeSource[] {
- buildWorkspaceDigest | function | export async function buildWorkspaceDigest(
- buildWorkspaceTreeSummary | function | export function buildWorkspaceTreeSummary(
- diffKnowledgeSources | function | export function diffKnowledgeSources(
- hasKnowledgeChanges | function | export function hasKnowledgeChanges(change: KnowledgeChange): boolean {
- parseKnowledgeManifest | function | export function parseKnowledgeManifest(raw: string | null): KnowledgeManifest | null {
- readManagedKnowledgeImports | function | export function readManagedKnowledgeImports(content: string): string[] {
- sanitizeGeneratedMarkdown | function | export function sanitizeGeneratedMarkdown(raw: string): string {
- setManagedKnowledgeBlock | function | export function setManagedKnowledgeBlock(content: string, imports: readonly string[]): string {
- summarizeKnowledgeChanges | function | export function summarizeKnowledgeChanges(change: KnowledgeChange, maxPerList = 80): string {

### 显著依赖

- ../../prompts/index.js | src/memory/knowledge.ts:2
- node:path | src/memory/knowledge.ts:1

## Invariants

- 静态骨架仅含可验证事实；细节见符号与依赖索引。
- `src/memory/knowledge.ts` 的模块 ID 由仓库相对路径确定，行号不参与。

@.iflow/index/symbols.md
@.iflow/index/deps.md
