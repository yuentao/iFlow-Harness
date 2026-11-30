# 模块 webview/src/highlight.ts

- 路径: webview/src/highlight.ts
- 符号数: 2

## Responsibility

- 由源文件 `webview/src/highlight.ts` 静态提取生成；语义摘要待 LLM 补全。

## Coupled files

- highlight.js/lib/common (webview/src/highlight.ts:1)

## Contract

### 关键导出

- escapeHtml | const | export const escapeHtml = (s: string): string =>
- renderCodeBlock | function | export function renderCodeBlock(text: string, lang: string | null | undefined): string | false {

### 显著依赖

- highlight.js/lib/common | webview/src/highlight.ts:1

## Invariants

- 静态骨架仅含可验证事实；细节见符号与依赖索引。
- `webview/src/highlight.ts` 的模块 ID 由仓库相对路径确定，行号不参与。

@.iflow/index/symbols.md
@.iflow/index/deps.md
