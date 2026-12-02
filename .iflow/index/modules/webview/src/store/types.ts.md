# 模块 webview/src/store/types.ts

- 路径: webview/src/store/types.ts
- 符号数: 6

## Responsibility

- 由源文件 `webview/src/store/types.ts` 静态提取生成；语义摘要待 LLM 补全。

## Coupled files

- ../../../shared/messages (webview/src/store/types.ts:1)
- ./slices/host (webview/src/store/types.ts:3)
- ./slices/qq (webview/src/store/types.ts:4)
- ./slices/session (webview/src/store/types.ts:5)
- ./slices/settings (webview/src/store/types.ts:6)
- ./slices/super (webview/src/store/types.ts:7)
- ./slices/toast (webview/src/store/types.ts:8)
- ./slices/ui (webview/src/store/types.ts:9)
- zustand (webview/src/store/types.ts:2)

## Contract

### 关键导出

- ChatStore | type | export type ChatStore =
- PendingOp | interface | export interface PendingOp {
- PendingOpKind | type | export type PendingOpKind = "profile" | "model" | "mode" | "think";
- StoreGetter | type | export type StoreGetter = StoreApi<ChatStore>["getState"];
- StoreSetter | type | export type StoreSetter = StoreApi<ChatStore>["setState"];
- ToastItem | interface | export interface ToastItem {

### 显著依赖

- ../../../shared/messages | webview/src/store/types.ts:1
- ./slices/host | webview/src/store/types.ts:3
- ./slices/qq | webview/src/store/types.ts:4
- ./slices/session | webview/src/store/types.ts:5
- ./slices/settings | webview/src/store/types.ts:6
- ./slices/super | webview/src/store/types.ts:7
- ./slices/toast | webview/src/store/types.ts:8
- ./slices/ui | webview/src/store/types.ts:9
- zustand | webview/src/store/types.ts:2

## Invariants

- 静态骨架仅含可验证事实；细节见符号与依赖索引。
- `webview/src/store/types.ts` 的模块 ID 由仓库相对路径确定，行号不参与。

`../../../../symbols.md`
`../../../../deps.md`
