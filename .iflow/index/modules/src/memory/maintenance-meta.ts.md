# 模块 src/memory/maintenance-meta.ts

- 路径: src/memory/maintenance-meta.ts
- 符号数: 12

## Responsibility

- 由源文件 `src/memory/maintenance-meta.ts` 静态提取生成；语义摘要待 LLM 补全。

## Coupled files

- ./extract.js (src/memory/maintenance-meta.ts:2)
- ./files.js (src/memory/maintenance-meta.ts:3)
- node:path (src/memory/maintenance-meta.ts:1)

## Contract

### 关键导出

- FactMeta | interface | export interface FactMeta {
- MAINTENANCE_DIR | const | export const MAINTENANCE_DIR = "memory-maintenance";
- MAINTENANCE_META_FILE | const | export const MAINTENANCE_META_FILE = "meta.json";
- MemoryMaintenanceMeta | interface | export interface MemoryMaintenanceMeta {
- emptyMeta | function | export function emptyMeta(): MemoryMaintenanceMeta {
- factFingerprint | function | export function factFingerprint(text: string): string {
- loadMeta | function | export async function loadMeta(home: string): Promise<MemoryMaintenanceMeta> {
- maintenanceDir | function | export function maintenanceDir(home: string): string {
- maintenanceMetaPath | function | export function maintenanceMetaPath(home: string): string {
- pruneMeta | function | export function pruneMeta(
- saveMeta | function | export async function saveMeta(home: string, meta: MemoryMaintenanceMeta): Promise<void> {
- touchFact | function | export function touchFact(

### 显著依赖

- ./extract.js | src/memory/maintenance-meta.ts:2
- ./files.js | src/memory/maintenance-meta.ts:3
- node:path | src/memory/maintenance-meta.ts:1

## Invariants

- 静态骨架仅含可验证事实；细节见符号与依赖索引。
- `src/memory/maintenance-meta.ts` 的模块 ID 由仓库相对路径确定，行号不参与。

@.iflow/index/symbols.md
@.iflow/index/deps.md
