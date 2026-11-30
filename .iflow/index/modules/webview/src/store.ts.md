# 模块 webview/src/store.ts

- 路径: webview/src/store.ts
- 符号数: 2

## Responsibility

- 由源文件 `webview/src/store.ts` 静态提取生成；语义摘要待 LLM 补全。

## Coupled files

- ../../shared/context-window (webview/src/store.ts:18)
- ../../shared/messages (webview/src/store.ts:17)
- ../../shared/super-agent (webview/src/store.ts:20)
- ../../shared/turn-changes (webview/src/store.ts:19)
- ./host-message-bus (webview/src/store.ts:21)
- ./i18n (webview/src/store.ts:22)
- ./store/handlers (webview/src/store.ts:23)
- ./store/handlers/context (webview/src/store.ts:24)
- ./store/runtime (webview/src/store.ts:33)
- ./store/slices/qq (webview/src/store.ts:34)
- ./store/slices/session (webview/src/store.ts:35)
- ./store/slices/settings (webview/src/store.ts:36)
- ./store/slices/super (webview/src/store.ts:37)
- ./store/slices/toast (webview/src/store.ts:38)
- ./store/slices/ui (webview/src/store.ts:39)
- ./store/types (webview/src/store.ts:40)
- zustand (webview/src/store.ts:1)

## Contract

### 关键导出

- setupHostListener | function | export function setupHostListener(): () => void {
- useChat | const | export const useChat = create<ChatStore>()((set, get, api) => ({

### 显著依赖

- ../../shared/context-window | webview/src/store.ts:18
- ../../shared/messages | webview/src/store.ts:17
- ../../shared/super-agent | webview/src/store.ts:20
- ../../shared/turn-changes | webview/src/store.ts:19
- ./host-message-bus | webview/src/store.ts:21
- ./i18n | webview/src/store.ts:22
- ./store/handlers | webview/src/store.ts:23
- ./store/handlers/context | webview/src/store.ts:24
- ./store/runtime | webview/src/store.ts:33
- ./store/slices/qq | webview/src/store.ts:34
- ./store/slices/session | webview/src/store.ts:35
- ./store/slices/settings | webview/src/store.ts:36
- ./store/slices/super | webview/src/store.ts:37
- ./store/slices/toast | webview/src/store.ts:38
- ./store/slices/ui | webview/src/store.ts:39
- ./store/types | webview/src/store.ts:40
- zustand | webview/src/store.ts:1

## Invariants

- 静态骨架仅含可验证事实；细节见符号与依赖索引。
- `webview/src/store.ts` 的模块 ID 由仓库相对路径确定，行号不参与。

@.iflow/index/symbols.md
@.iflow/index/deps.md
