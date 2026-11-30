# 模块 src/panel/super-store.ts

- 路径: src/panel/super-store.ts
- 符号数: 30

## Responsibility

- 由源文件 `src/panel/super-store.ts` 静态提取生成；语义摘要待 LLM 补全。

## Coupled files

- ../../shared/messages.js (src/panel/super-store.ts:24)
- ../../shared/super-agent.js (src/panel/super-store.ts:25)
- node:crypto (src/panel/super-store.ts:20)
- node:fs (src/panel/super-store.ts:21)
- node:fs/promises (src/panel/super-store.ts:22)
- node:path (src/panel/super-store.ts:23)

## Contract

### 关键导出

- MAX_SUPER_ARCHIVE_DIAGNOSTICS | const | export const MAX_SUPER_ARCHIVE_DIAGNOSTICS = 200;
- MAX_SUPER_ARCHIVE_DIAGNOSTIC_TEXT | const | export const MAX_SUPER_ARCHIVE_DIAGNOSTIC_TEXT = 500;
- SuperArchiveDamage | type | export type SuperArchiveDamage =
- SuperArchiveDiagnosticEvent | interface | export interface SuperArchiveDiagnosticEvent {
- SuperArchiveDiagnosticKind | type | export type SuperArchiveDiagnosticKind =
- SuperArchiveDiagnosticLevel | type | export type SuperArchiveDiagnosticLevel = "info" | "warn" | "error";
- SuperArchiveFailureInfo | interface | export interface SuperArchiveFailureInfo {
- SuperArchiveFailureKind | type | export type SuperArchiveFailureKind = "retryable" | "terminal" | "blocked" | "interrupted";
- SuperArchiveRecord | interface | export interface SuperArchiveRecord extends PersistedSuperSession {
- SuperRecoveryClassification | interface | export interface SuperRecoveryClassification {
- SuperRecoveryFacts | interface | export interface SuperRecoveryFacts {
- SuperRecoveryState | type | export type SuperRecoveryState =
- SuperSessionArchiveRead | interface | export interface SuperSessionArchiveRead {
- awaitSuperSessionArchiveWrite | function | export async function awaitSuperSessionArchiveWrite(
- classifySuperRecovery | function | export function classifySuperRecovery(
- deleteSuperSessionArchive | function | export async function deleteSuperSessionArchive(baseDir: string, sessionId: string): Promise<void> {
- deleteSuperTranscriptSnapshot | function | export async function deleteSuperTranscriptSnapshot(baseDir: string, childId: string): Promise<void> {
- listSuperSessionArchiveFiles | function | export async function listSuperSessionArchiveFiles(baseDir: string): Promise<string[]> {
- listSuperTranscriptFiles | function | export async function listSuperTranscriptFiles(baseDir: string): Promise<string[]> {
- readSuperSessionArchive | function | export async function readSuperSessionArchive(
- readSuperTranscriptSnapshot | function | export async function readSuperTranscriptSnapshot(baseDir: string, childId: string): Promise<Block[]> {
- sanitizeSuperArchiveRecord | function | export function sanitizeSuperArchiveRecord(record: SuperArchiveRecord): SuperArchiveRecord {
- superArchiveRecordFingerprint | function | export function superArchiveRecordFingerprint(record: SuperArchiveRecord): string {
- superArchiveStoreFingerprint | function | export function superArchiveStoreFingerprint(
- superSessionFileName | function | export function superSessionFileName(sessionId: string): string {
- superSessionsDir | function | export function superSessionsDir(baseDir: string): string {
- superStoreWriteTrackingSizes | function | export function superStoreWriteTrackingSizes(): { pending: number; lastWritten: number } {
- superTranscriptFileName | function | export function superTranscriptFileName(childId: string): string {
- writeSuperSessionArchive | function | export async function writeSuperSessionArchive(
- writeSuperTranscriptSnapshot | function | export async function writeSuperTranscriptSnapshot(

### 显著依赖

- ../../shared/messages.js | src/panel/super-store.ts:24
- ../../shared/super-agent.js | src/panel/super-store.ts:25
- node:crypto | src/panel/super-store.ts:20
- node:fs | src/panel/super-store.ts:21
- node:fs/promises | src/panel/super-store.ts:22
- node:path | src/panel/super-store.ts:23

## Invariants

- 静态骨架仅含可验证事实；细节见符号与依赖索引。
- `src/panel/super-store.ts` 的模块 ID 由仓库相对路径确定，行号不参与。

@.iflow/index/symbols.md
@.iflow/index/deps.md
