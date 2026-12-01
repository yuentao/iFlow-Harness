# 模块 src/extension.ts

- 路径: src/extension.ts
- 符号数: 2

## Responsibility

- 由源文件 `src/extension.ts` 静态提取生成；语义摘要待 LLM 补全。

## Coupled files

- ./acp/jsonrpc.js (src/extension.ts:5)
- ./panel/panel.js (src/extension.ts:3)
- ./panel/terminal.js (src/extension.ts:4)
- node:path (src/extension.ts:2)
- vscode (src/extension.ts:1)

## Contract

### 关键导出

- activate | function | export function activate(context: vscode.ExtensionContext): void {
- deactivate | function | export async function deactivate(): Promise<void> {

### 显著依赖

- ./acp/jsonrpc.js | src/extension.ts:5
- ./panel/panel.js | src/extension.ts:3
- ./panel/terminal.js | src/extension.ts:4
- node:path | src/extension.ts:2
- vscode | src/extension.ts:1

## Invariants

- 静态骨架仅含可验证事实；细节见符号与依赖索引。
- `src/extension.ts` 的模块 ID 由仓库相对路径确定，行号不参与。

@.iflow/index/symbols.md
@.iflow/index/deps.md
