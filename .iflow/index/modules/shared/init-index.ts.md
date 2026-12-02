# Module shared/init-index.ts

- Path: shared/init-index.ts
- Symbol count: 72

## Responsibility

- Statically extracted from source file `shared/init-index.ts`; semantic summary pending LLM enrichment.

## Coupled files

- shared/init-index.ts

## Contract

### Key Exports

- AliasMap | type | export type AliasMap = Record<string, string>;
- BudgetCheck | interface | export interface BudgetCheck {
- CARD_SECTION_TITLES | const | export const CARD_SECTION_TITLES = [
- CardSanitizeResult | interface | export interface CardSanitizeResult {
- CentralityEdge | interface | export interface CentralityEdge {
- ContentHasher | type | export type ContentHasher = (content: string) => string;
- INDEX_TOKEN_BUDGETS | const | export const INDEX_TOKEN_BUDGETS = {
- INIT_INDEX_SCHEMA_VERSION | const | export const INIT_INDEX_SCHEMA_VERSION = 4 as const;
- IndexBudgetExceeded | interface | export interface IndexBudgetExceeded {
- IndexBudgetKind | type | export type IndexBudgetKind = keyof typeof INDEX_TOKEN_BUDGETS;
- IndexDrift | interface | export interface IndexDrift {
- IndexRootGroup | interface | export interface IndexRootGroup {
- IndexScope | type | export type IndexScope = "index" | "observe";
- IndexScopeConfig | interface | export interface IndexScopeConfig {
- IndexScopeConfigIssue | type | export type IndexScopeConfigIssue =
- IndexScopeConfigResult | interface | export interface IndexScopeConfigResult {
- InitIndexDiff | interface | export interface InitIndexDiff {
- InitIndexEntry | interface | export interface InitIndexEntry {
- InitIndexManifest | interface | export interface InitIndexManifest {
- InitIndexPartialBatch | interface | export interface InitIndexPartialBatch {
- InitIndexStats | interface | export interface InitIndexStats {
- ManifestParseFailure | type | export type ManifestParseFailure = "empty" | "invalid-json" | "invalid-shape" | "unknown-version";
- ManifestParseResult | type | export type ManifestParseResult =
- PointerCheck | interface | export interface PointerCheck {
- Tokenizer | type | export type Tokenizer = (text: string) => number;
- cardSectionTitles | function | export function cardSectionTitles(content: string): Set<string> {
- checkIndexReferences | function | export function checkIndexReferences(
- checkManagedPointers | function | export function checkManagedPointers(
- checkPointerReachability | function | export function checkPointerReachability(
- checkTokenBudget | function | export function checkTokenBudget(
- computeInDegreeMap | function | export function computeInDegreeMap(edges: readonly CentralityEdge[]): Map<string, number> {
- computeIndexDrift | function | export function computeIndexDrift(args: {
- computeInputFingerprint | function | export function computeInputFingerprint(
- createAliasMap | function | export function createAliasMap(entries: readonly InitIndexEntry[]): AliasMap {
- defaultContentHasher | function | export function defaultContentHasher(content: string): string {
- diffIndexEntries | function | export function diffIndexEntries(
- emptyIndexDrift | function | export function emptyIndexDrift(): IndexDrift {
- emptyIndexScopeConfig | function | export function emptyIndexScopeConfig(): IndexScopeConfig {
- estimateEntryTokens | function | export function estimateEntryTokens(entry: InitIndexEntry, tokenizer?: Tokenizer): number {
- estimateIndexTokens | function | export function estimateIndexTokens(text: string, tokenizer: Tokenizer = heuristicIndexTokens): number {
- estimateManifestTokens | function | export function estimateManifestTokens(manifest: InitIndexManifest, tokenizer?: Tokenizer): number {
- evaluateCardOutputBudget | function | export function evaluateCardOutputBudget(text: string, tokenizer?: Tokenizer): BudgetCheck {
- evaluateRootIndexBudget | function | export function evaluateRootIndexBudget(
- extractIndexReferences | function | export function extractIndexReferences(content: string): string[] {
- extractPointers | function | export function extractPointers(content: string): string[] {
- fnv1a32 | function | export function fnv1a32(content: string): number {
- groupEntriesByTopDir | function | export function groupEntriesByTopDir(entries: readonly InitIndexEntry[]): IndexRootGroup[] {
- hasCentrality | function | export function hasCentrality(
- hasIndexChanges | function | export function hasIndexChanges(diff: InitIndexDiff): boolean {
- hasIndexDrift | function | export function hasIndexDrift(drift: IndexDrift): boolean {
- hashContent | function | export function hashContent(content: string, hasher: ContentHasher = defaultContentHasher): string {
- heuristicIndexTokens | function | export function heuristicIndexTokens(text: string): number {
- makeModuleId | function | export function makeModuleId(value: string): string {
- makeSymbolId | function | export function makeSymbolId(moduleId: string, name: string, kind: string): string {
- migrateManifest | function | export function migrateManifest(value: unknown): ManifestParseResult {
- missingCardSections | function | export function missingCardSections(content: string): string[] {
- normalizeRepoPath | function | export function normalizeRepoPath(value: string): string {
- parseAliases | function | export function parseAliases(raw: string | null): AliasMap {
- parseIndexScopeConfig | function | export function parseIndexScopeConfig(raw: string | null): IndexScopeConfigResult {
- parseManifest | function | export function parseManifest(raw: string | null): ManifestParseResult {
- rankPathsByCentrality | function | export function rankPathsByCentrality(
- registerAlias | function | export function registerAlias(aliases: AliasMap, path: string, id: string): AliasMap {
- registerRename | function | export function registerRename(aliases: AliasMap, oldPath: string, newPath: string): AliasMap {
- relativeIndexPointer | function | export function relativeIndexPointer(fromRelPath: string, toRelPath: string): string {
- renderIndexReference | function | export function renderIndexReference(fromRelPath: string, toRelPath: string): string {
- resolveAlias | function | export function resolveAlias(aliases: AliasMap, pathOrId: string): string | undefined {
- resolveIndexPointer | function | export function resolveIndexPointer(fromRelPath: string, pointer: string): string {
- sanitizeCardPathRefs | function | export function sanitizeCardPathRefs(
- serializeAliases | function | export function serializeAliases(aliases: AliasMap): string {
- serializeManifest | function | export function serializeManifest(manifest: InitIndexManifest): string {
- sortAndDedupEntries | function | export function sortAndDedupEntries(entries: readonly InitIndexEntry[]): InitIndexEntry[] {
- topCentralityPaths | function | export function topCentralityPaths(

### Notable Dependencies

- (none)

## Invariants

- Static skeleton contains only verifiable facts; see the symbol and dependency indexes for details.
- Module ID for `shared/init-index.ts` is derived from the repo-relative path; line numbers are not considered.

`../../symbols.md`
`../../deps.md`
