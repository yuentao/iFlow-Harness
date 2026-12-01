# 模块 src/acp/jsonrpc.ts

- 路径: src/acp/jsonrpc.ts
- 符号数: 18

## Responsibility

- 由源文件 `src/acp/jsonrpc.ts` 静态提取生成；语义摘要待 LLM 补全。

## Coupled files

- ../../shared/error-patterns.js (src/acp/jsonrpc.ts:9)
- node:buffer (src/acp/jsonrpc.ts:8)
- node:util (src/acp/jsonrpc.ts:7)

## Contract

### 关键导出

- JsonRpcError | interface | export interface JsonRpcError {
- JsonRpcErrorCode | const | export const JsonRpcErrorCode = {
- JsonRpcMessage | type | export type JsonRpcMessage = JsonRpcRequest | JsonRpcNotification | JsonRpcResponse;
- JsonRpcNotification | interface | export interface JsonRpcNotification {
- JsonRpcPeer | class | export class JsonRpcPeer {
- JsonRpcRequest | interface | export interface JsonRpcRequest {
- JsonRpcResponse | interface | export interface JsonRpcResponse {
- NdjsonParser | class | export class NdjsonParser {
- NotificationHandler | type | export type NotificationHandler = (params: unknown) => void;
- PendingRequest | interface | export interface PendingRequest {
- RequestHandler | type | export type RequestHandler = (params: unknown) => Promise<unknown> | unknown;
- WireTap | type | export type WireTap = (direction: "out" | "in", message: Record<string, unknown>) => void;
- errorMessage | function | export function errorMessage(error: unknown): string {
- isContextOverflowError | function | export function isContextOverflowError(error: unknown): boolean {
- isRateLimitError | function | export function isRateLimitError(error: unknown): boolean {
- isRequestTimeoutError | function | export function isRequestTimeoutError(error: unknown): boolean {
- isThinkingUnsupportedError | function | export function isThinkingUnsupportedError(error: unknown): boolean {
- isTransientStreamError | function | export function isTransientStreamError(error: unknown): boolean {

### 显著依赖

- ../../shared/error-patterns.js | src/acp/jsonrpc.ts:9
- node:buffer | src/acp/jsonrpc.ts:8
- node:util | src/acp/jsonrpc.ts:7

## Invariants

- 静态骨架仅含可验证事实；细节见符号与依赖索引。
- `src/acp/jsonrpc.ts` 的模块 ID 由仓库相对路径确定，行号不参与。

@.iflow/index/symbols.md
@.iflow/index/deps.md
