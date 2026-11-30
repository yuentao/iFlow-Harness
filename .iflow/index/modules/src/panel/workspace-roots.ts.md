# 模块 src/panel/workspace-roots.ts

- 路径: src/panel/workspace-roots.ts
- 符号数: 7

## Responsibility

- 由源文件 `src/panel/workspace-roots.ts` 静态提取生成；语义摘要待 LLM 补全。

## Coupled files

- ../../shared/messages.js (src/panel/workspace-roots.ts:28)
- node:fs (src/panel/workspace-roots.ts:27)
- node:path (src/panel/workspace-roots.ts:26)

## Contract

### 关键导出

- aliasForRootPath | function | export function aliasForRootPath(rootPath: string): string {
- buildAddDirs | function | export function buildAddDirs(
- buildWorkspaceRootsUi | function | export function buildWorkspaceRootsUi(
- collectWorkspaceRoots | function | export function collectWorkspaceRoots(
- normalizeSelection | function | export function normalizeSelection(
- rewriteRootMentions | function | export function rewriteRootMentions(
- workspaceRootsFrom | function | export function workspaceRootsFrom(

### 显著依赖

- ../../shared/messages.js | src/panel/workspace-roots.ts:28
- node:fs | src/panel/workspace-roots.ts:27
- node:path | src/panel/workspace-roots.ts:26

## Invariants

- 静态骨架仅含可验证事实；细节见符号与依赖索引。
- `src/panel/workspace-roots.ts` 的模块 ID 由仓库相对路径确定，行号不参与。

@.iflow/index/symbols.md
@.iflow/index/deps.md
