# 模块 src/acp/client.ts

- 路径: src/acp/client.ts
- 符号数: 4

## Responsibility

- 由源文件 `src/acp/client.ts` 静态提取生成；语义摘要待 LLM 补全。

## Coupled files

- ./jsonrpc.js (src/acp/client.ts:28)
- ./protocol.js (src/acp/client.ts:27)
- node:child_process (src/acp/client.ts:1)
- node:fs (src/acp/client.ts:3)
- node:fs/promises (src/acp/client.ts:4)
- node:path (src/acp/client.ts:5)
- node:util (src/acp/client.ts:2)

## Contract

### 关键导出

- AcpClient | class | export class AcpClient {
- AcpClientCallbacks | interface | export interface AcpClientCallbacks {
- AcpClientOptions | interface | export interface AcpClientOptions {
- PathBoundaryError | class | export class PathBoundaryError extends Error {

### 显著依赖

- ./jsonrpc.js | src/acp/client.ts:28
- ./protocol.js | src/acp/client.ts:27
- node:child_process | src/acp/client.ts:1
- node:fs | src/acp/client.ts:3
- node:fs/promises | src/acp/client.ts:4
- node:path | src/acp/client.ts:5
- node:util | src/acp/client.ts:2

## Invariants

- 静态骨架仅含可验证事实；细节见符号与依赖索引。
- `src/acp/client.ts` 的模块 ID 由仓库相对路径确定，行号不参与。

@.iflow/index/symbols.md
@.iflow/index/deps.md
