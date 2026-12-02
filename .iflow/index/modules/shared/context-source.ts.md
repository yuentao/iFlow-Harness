# Module shared/context-source.ts

- Path: shared/context-source.ts
- Symbol count: 17

## Responsibility

- Statically extracted from source file `shared/context-source.ts`; semantic summary pending LLM enrichment.

## Coupled files

- ./messages.js (shared/context-source.ts:17)

## Contract

### Key Exports

- CONTEXT_CHAR_LIMITS | const | export const CONTEXT_CHAR_LIMITS = {
- DiagnosticLineUi | interface | export interface DiagnosticLineUi {
- FOLDER_LISTING_MAX | const | export const FOLDER_LISTING_MAX = 200;
- TerminalCommandEntryUi | interface | export interface TerminalCommandEntryUi {
- assembleContextSections | function | export function assembleContextSections(
- buildFolderListing | function | export function buildFolderListing(rels: readonly string[], folderRel: string): string {
- buildGitReport | function | export function buildGitReport(statusPorcelain: string, diff: string, truncated: boolean): string {
- buildTerminalReport | function | export function buildTerminalReport(entries: readonly TerminalCommandEntryUi[]): string {
- decodeResponseText | function | export function decodeResponseText(bytes: Uint8Array, contentType: string): string {
- extractHtmlText | function | export function extractHtmlText(html: string): string {
- extractMetaFallback | function | export function extractMetaFallback(html: string): string {
- formatContextSection | function | export function formatContextSection(ctx: ContextRefUi, title: string): string {
- formatDiagnosticsReport | function | export function formatDiagnosticsReport(entries: readonly DiagnosticLineUi[]): string {
- formatGitStatus | function | export function formatGitStatus(porcelain: string): string {
- isHttpUrl | function | export function isHttpUrl(raw: string): boolean {
- normalizeFolderRel | function | export function normalizeFolderRel(query: string): string {
- truncateChars | function | export function truncateChars(text: string, max: number): string {

### Notable Dependencies

- ./messages.js | shared/context-source.ts:17

## Invariants

- Static skeleton contains only verifiable facts; see the symbol and dependency indexes for details.
- Module ID for `shared/context-source.ts` is derived from the repo-relative path; line numbers are not considered.

`../../symbols.md`
`../../deps.md`
