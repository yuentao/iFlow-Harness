# 模块 webview/src/components/initindexcard.tsx

- 路径: webview/src/components/InitIndexCard.tsx
- 符号数: 3

## Responsibility

- 由源文件 `webview/src/components/InitIndexCard.tsx` 静态提取生成；语义摘要待 LLM 补全。

## Coupled files

- ../../../shared/messages (webview/src/components/InitIndexCard.tsx:3)
- ../i18n (webview/src/components/InitIndexCard.tsx:4)
- ../store (webview/src/components/InitIndexCard.tsx:5)
- ../use-host-message (webview/src/components/InitIndexCard.tsx:6)
- ./ui (webview/src/components/InitIndexCard.tsx:7)
- lucide-react (webview/src/components/InitIndexCard.tsx:2)
- react (webview/src/components/InitIndexCard.tsx:1)

## Contract

### 关键导出

- InitIndexCard | function | export function InitIndexCard({
- InitIndexProgress | type | export type InitIndexProgress = Extract<HostToWebview, { type: "initIndexProgress" }>;
- useInitIndexProgress | function | export function useInitIndexProgress(): InitIndexProgress | null {

### 显著依赖

- ../../../shared/messages | webview/src/components/InitIndexCard.tsx:3
- ../i18n | webview/src/components/InitIndexCard.tsx:4
- ../store | webview/src/components/InitIndexCard.tsx:5
- ../use-host-message | webview/src/components/InitIndexCard.tsx:6
- ./ui | webview/src/components/InitIndexCard.tsx:7
- lucide-react | webview/src/components/InitIndexCard.tsx:2
- react | webview/src/components/InitIndexCard.tsx:1

## Invariants

- 静态骨架仅含可验证事实；细节见符号与依赖索引。
- `webview/src/components/InitIndexCard.tsx` 的模块 ID 由仓库相对路径确定，行号不参与。

@.iflow/index/symbols.md
@.iflow/index/deps.md
