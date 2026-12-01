# 模块 webview/src/components/messagelist.tsx

- 路径: webview/src/components/MessageList.tsx
- 符号数: 4

## Responsibility

- 由源文件 `webview/src/components/MessageList.tsx` 静态提取生成；语义摘要待 LLM 补全。

## Coupled files

- ../../../shared/messages (webview/src/components/MessageList.tsx:54)
- ../../../shared/super-tool-call (webview/src/components/MessageList.tsx:67)
- ../../../shared/turn-changes (webview/src/components/MessageList.tsx:66)
- ../assets/iflow.svg (webview/src/components/MessageList.tsx:69)
- ../i18n (webview/src/components/MessageList.tsx:58)
- ../initializing-label (webview/src/components/MessageList.tsx:59)
- ../store (webview/src/components/MessageList.tsx:57)
- ./DiffView (webview/src/components/MessageList.tsx:64)
- ./ErrorBoundary (webview/src/components/MessageList.tsx:60)
- ./InitIndexCard (webview/src/components/MessageList.tsx:61)
- ./Markdown (webview/src/components/MessageList.tsx:62)
- ./SuperDirectiveCard (webview/src/components/MessageList.tsx:63)
- ./TurnChanges (webview/src/components/MessageList.tsx:65)
- ./ui (webview/src/components/MessageList.tsx:68)
- lucide-react (webview/src/components/MessageList.tsx:46)
- react (webview/src/components/MessageList.tsx:10)
- zustand/react/shallow (webview/src/components/MessageList.tsx:56)

## Contract

### 关键导出

- BlockChrome | type | export type BlockChrome = "card" | "flat";
- BlockView | const | export const BlockView = memo(function BlockView({
- MessageList | function | export function MessageList() {
- pickStreamingNotice | function | export function pickStreamingNotice(

### 显著依赖

- ../../../shared/messages | webview/src/components/MessageList.tsx:54
- ../../../shared/super-tool-call | webview/src/components/MessageList.tsx:67
- ../../../shared/turn-changes | webview/src/components/MessageList.tsx:66
- ../assets/iflow.svg | webview/src/components/MessageList.tsx:69
- ../i18n | webview/src/components/MessageList.tsx:58
- ../initializing-label | webview/src/components/MessageList.tsx:59
- ../store | webview/src/components/MessageList.tsx:57
- ./DiffView | webview/src/components/MessageList.tsx:64
- ./ErrorBoundary | webview/src/components/MessageList.tsx:60
- ./InitIndexCard | webview/src/components/MessageList.tsx:61
- ./Markdown | webview/src/components/MessageList.tsx:62
- ./SuperDirectiveCard | webview/src/components/MessageList.tsx:63
- ./TurnChanges | webview/src/components/MessageList.tsx:65
- ./ui | webview/src/components/MessageList.tsx:68
- lucide-react | webview/src/components/MessageList.tsx:46
- react | webview/src/components/MessageList.tsx:10
- zustand/react/shallow | webview/src/components/MessageList.tsx:56

## Invariants

- 静态骨架仅含可验证事实；细节见符号与依赖索引。
- `webview/src/components/MessageList.tsx` 的模块 ID 由仓库相对路径确定，行号不参与。

@.iflow/index/symbols.md
@.iflow/index/deps.md
