# 模块 webview/src/host-message-bus.ts

- 路径: webview/src/host-message-bus.ts
- 符号数: 4

## Responsibility

- 由源文件 `webview/src/host-message-bus.ts` 静态提取生成；语义摘要待 LLM 补全。

## Coupled files

- ../../shared/messages (webview/src/host-message-bus.ts:1)

## Contract

### 关键导出

- HostMessageHandler | type | export type HostMessageHandler = (msg: HostToWebview) => void;
- installHostMessageSink | function | export function installHostMessageSink(handler: HostMessageHandler): () => void {
- isKnownHostMessageType | function | export function isKnownHostMessageType(type: string): boolean {
- subscribeHostMessage | function | export function subscribeHostMessage(type: string, handler: HostMessageHandler): () => void {

### 显著依赖

- ../../shared/messages | webview/src/host-message-bus.ts:1

## Invariants

- 静态骨架仅含可验证事实；细节见符号与依赖索引。
- `webview/src/host-message-bus.ts` 的模块 ID 由仓库相对路径确定，行号不参与。

@.iflow/index/symbols.md
@.iflow/index/deps.md
