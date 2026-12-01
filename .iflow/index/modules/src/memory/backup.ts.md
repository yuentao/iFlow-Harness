# 模块 src/memory/backup.ts

- 路径: src/memory/backup.ts
- 符号数: 8

## Responsibility

- 由源文件 `src/memory/backup.ts` 静态提取生成；语义摘要待 LLM 补全。

## Coupled files

- ./files.js (src/memory/backup.ts:3)
- node:fs/promises (src/memory/backup.ts:1)
- node:path (src/memory/backup.ts:2)

## Contract

### 关键导出

- BACKUP_DIR | const | export const BACKUP_DIR = "memory-backups";
- BackupEntry | interface | export interface BackupEntry {
- CreateBackupResult | interface | export interface CreateBackupResult {
- backupDir | function | export function backupDir(home: string): string {
- createBackup | function | export async function createBackup(
- listBackups | function | export async function listBackups(home: string, basename: string): Promise<BackupEntry[]> {
- pruneBackups | function | export async function pruneBackups(home: string, keep: number): Promise<number> {
- readBackup | function | export async function readBackup(filePath: string): Promise<string | null> {

### 显著依赖

- ./files.js | src/memory/backup.ts:3
- node:fs/promises | src/memory/backup.ts:1
- node:path | src/memory/backup.ts:2

## Invariants

- 静态骨架仅含可验证事实；细节见符号与依赖索引。
- `src/memory/backup.ts` 的模块 ID 由仓库相对路径确定，行号不参与。

@.iflow/index/symbols.md
@.iflow/index/deps.md
