# 模块 src/memory/init-index.ts

- 路径: src/memory/init-index.ts
- 符号数: 50

## Responsibility

- 由源文件 `src/memory/init-index.ts` 静态提取生成；语义摘要待 LLM 补全。

## Coupled files

- ,  (src/memory/init-index.ts:1309)
- ../../prompts/index.js (src/memory/init-index.ts:19)
- ../../shared/init-index.js (src/memory/init-index.ts:53)
- ../../shared/json-extract.js (src/memory/init-index.ts:54)
- ../../shared/panel-constants.js (src/memory/init-index.ts:61)
- ../acp/complete.js (src/memory/init-index.ts:57)
- ./files.js (src/memory/init-index.ts:56)
- ./knowledge.js (src/memory/init-index.ts:55)
- node:path (src/memory/init-index.ts:18)
- vscode (src/memory/init-index.ts:17)

## Contract

### 关键导出

- DEFAULT_IGNORE_PATTERNS | const | export const DEFAULT_IGNORE_PATTERNS = [
- ENRICHMENT_TIME_BUDGET_MS | const | export const ENRICHMENT_TIME_BUDGET_MS = 10 * 60 * 1000;
- ENRICH_BATCH_MAX_CHARS | const | export const ENRICH_BATCH_MAX_CHARS = 48_000;
- ENRICH_BATCH_MAX_FILES | const | export const ENRICH_BATCH_MAX_FILES = 8;
- ENRICH_BATCH_MAX_OUTPUT_TOKENS | const | export const ENRICH_BATCH_MAX_OUTPUT_TOKENS = INDEX_TOKEN_BUDGETS.llmWrite;
- ENRICH_DEFAULT_CONCURRENCY | const | export const ENRICH_DEFAULT_CONCURRENCY = 6;
- ENRICH_FILE_OUTLINE_CHARS | const | export const ENRICH_FILE_OUTLINE_CHARS = 4_000;
- ENRICH_MAX_CONCURRENCY | const | export const ENRICH_MAX_CONCURRENCY = 8;
- ENRICH_OUTLINE_HEAD_LINES | const | export const ENRICH_OUTLINE_HEAD_LINES = 60;
- EnrichmentBatch | interface | export interface EnrichmentBatch {
- EnrichmentBatchProgress | interface | export interface EnrichmentBatchProgress {
- EnrichmentStopReason | type | export type EnrichmentStopReason =
- EnvelopeParseResult | type | export type EnvelopeParseResult =
- INDEX_DIR | const | export const INDEX_DIR = ".iflow/index";
- INDEX_DRIFT_REPORT | const | export const INDEX_DRIFT_REPORT = `${INDEX_DIR}/drift.md`;
- INDEX_MANAGED_END | const | export const INDEX_MANAGED_END = "<!-- iflow-harness:init-index:end -->";
- INDEX_MANAGED_START | const | export const INDEX_MANAGED_START = "<!-- iflow-harness:init-index:start -->";
- INDEX_MANIFEST | const | export const INDEX_MANIFEST = `${INDEX_DIR}/manifest.json`;
- INDEX_POINTER | const | export const INDEX_POINTER = INDEX_ROOT_CARD;
- INDEX_RETRY_MAX_DEPTH | const | export const INDEX_RETRY_MAX_DEPTH = 3;
- INDEX_ROOT_CARD | const | export const INDEX_ROOT_CARD = `${INDEX_DIR}/root.md`;
- INDEX_SCOPE_CONFIG | const | export const INDEX_SCOPE_CONFIG = ".iflow/index-scope.json";
- IndexCompletion | type | export type IndexCompletion = (
- IndexFs | interface | export interface IndexFs {
- IndexGenerationDeps | interface | export interface IndexGenerationDeps {
- IndexGenerationOptions | interface | export interface IndexGenerationOptions {
- IndexGenerationResult | interface | export interface IndexGenerationResult {
- IndexMode | type | export type IndexMode = "full" | "incremental";
- IndexSourceFile | interface | export interface IndexSourceFile {
- OverBudgetCard | interface | export interface OverBudgetCard {
- ParsedIndexEnvelope | interface | export interface ParsedIndexEnvelope {
- ROOT_CENTRALITY_HUB_LIMIT | const | export const ROOT_CENTRALITY_HUB_LIMIT = 16;
- VSCODE_INDEX_EXCLUDE | const | export const VSCODE_INDEX_EXCLUDE = "**/{node_modules,.git,.iflow,dist,vendor,coverage}/**";
- applyIndexPointers | function | export async function applyIndexPointers(
- buildEnrichmentOutline | function | export function buildEnrichmentOutline(
- cardIndexPath | function | export function cardIndexPath(moduleId: string): string {
- compileIgnoreRules | function | export function compileIgnoreRules(lines: readonly string[]): IgnoreRule[] {
- createVscodeIndexFs | function | export function createVscodeIndexFs(workspaceRoot: string): IndexFs {
- extractDependencies | function | export function extractDependencies(doc: SourceDoc): DepEdge[] {
- extractSymbols | function | export function extractSymbols(doc: SourceDoc): ExtractedSymbol[] {
- filterIndexFiles | function | export function filterIndexFiles(
- isIgnoredByRules | function | export function isIgnoredByRules(rel: string, rules: readonly IgnoreRule[]): boolean {
- parseIndexEnvelope | function | export function parseIndexEnvelope(
- partitionEnrichmentBatches | function | export function partitionEnrichmentBatches(
- readManagedIndexPointers | function | export function readManagedIndexPointers(content: string): string[] {
- resolveIndexPath | function | export function resolveIndexPath(workspaceRoot: string, rel: string): string {
- rootGroupIndexPath | function | export function rootGroupIndexPath(dir: string): string {
- runIndexGeneration | function | export async function runIndexGeneration(input: {
- setManagedIndexBlock | function | export function setManagedIndexBlock(content: string, pointers: readonly string[]): string {
- validateIndexCardPath | function | export function validateIndexCardPath(raw: unknown): string | null {

### 显著依赖

- ,  | src/memory/init-index.ts:1309
- ../../prompts/index.js | src/memory/init-index.ts:19
- ../../shared/init-index.js | src/memory/init-index.ts:53
- ../../shared/json-extract.js | src/memory/init-index.ts:54
- ../../shared/panel-constants.js | src/memory/init-index.ts:61
- ../acp/complete.js | src/memory/init-index.ts:57
- ./files.js | src/memory/init-index.ts:56
- ./knowledge.js | src/memory/init-index.ts:55
- node:path | src/memory/init-index.ts:18
- vscode | src/memory/init-index.ts:17

## Invariants

- 静态骨架仅含可验证事实；细节见符号与依赖索引。
- `src/memory/init-index.ts` 的模块 ID 由仓库相对路径确定，行号不参与。

@.iflow/index/symbols.md
@.iflow/index/deps.md
