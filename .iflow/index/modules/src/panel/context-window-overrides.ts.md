# 模块 src/panel/context-window-overrides.ts

- 路径: src/panel/context-window-overrides.ts
- 符号数: 3

## Responsibility

- 由源文件 `src/panel/context-window-overrides.ts` 静态提取生成；语义摘要待 LLM 补全。

## Coupled files

- ../../shared/context-window-overrides.js (src/panel/context-window-overrides.ts:16)
- ../../shared/context-window.js (src/panel/context-window-overrides.ts:15)
- ../../shared/messages.js (src/panel/context-window-overrides.ts:17)
- vscode (src/panel/context-window-overrides.ts:14)

## Contract

### 关键导出

- ContextWindowOverridesHost | interface | export interface ContextWindowOverridesHost {
- postContextWindowOverrides | function | export function postContextWindowOverrides(host: ContextWindowOverridesHost): void {
- saveContextWindowOverrides | function | export async function saveContextWindowOverrides(

### 显著依赖

- ../../shared/context-window-overrides.js | src/panel/context-window-overrides.ts:16
- ../../shared/context-window.js | src/panel/context-window-overrides.ts:15
- ../../shared/messages.js | src/panel/context-window-overrides.ts:17
- vscode | src/panel/context-window-overrides.ts:14

## Invariants

- 静态骨架仅含可验证事实；细节见符号与依赖索引。
- `src/panel/context-window-overrides.ts` 的模块 ID 由仓库相对路径确定，行号不参与。

@.iflow/index/symbols.md
@.iflow/index/deps.md
