# 模块 webview/src/components/markdown.tsx

- 路径: webview/src/components/Markdown.tsx
- 符号数: 3

## Responsibility

- 由源文件 `webview/src/components/Markdown.tsx` 静态提取生成；语义摘要待 LLM 补全。

## Coupled files

- ../highlight (webview/src/components/Markdown.tsx:5)
- ../i18n (webview/src/components/Markdown.tsx:6)
- ../store (webview/src/components/Markdown.tsx:4)
- dompurify (webview/src/components/Markdown.tsx:3)
- marked (webview/src/components/Markdown.tsx:2)
- mermaid (webview/src/components/Markdown.tsx:39)
- react (webview/src/components/Markdown.tsx:1)

## Contract

### 关键导出

- Markdown | const | export const Markdown = memo(MarkdownImpl, (a, b) =>
- MarkdownProps | interface | export interface MarkdownProps {
- copyText | function | export function copyText(text: string): Promise<void> {

### 显著依赖

- ../highlight | webview/src/components/Markdown.tsx:5
- ../i18n | webview/src/components/Markdown.tsx:6
- ../store | webview/src/components/Markdown.tsx:4
- dompurify | webview/src/components/Markdown.tsx:3
- marked | webview/src/components/Markdown.tsx:2
- mermaid | webview/src/components/Markdown.tsx:39
- react | webview/src/components/Markdown.tsx:1

## Invariants

- 静态骨架仅含可验证事实；细节见符号与依赖索引。
- `webview/src/components/Markdown.tsx` 的模块 ID 由仓库相对路径确定，行号不参与。

`../../../../symbols.md`
`../../../../deps.md`
