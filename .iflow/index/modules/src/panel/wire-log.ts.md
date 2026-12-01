# 模块 src/panel/wire-log.ts

- 路径: src/panel/wire-log.ts
- 符号数: 4

## Responsibility

- 由源文件 `src/panel/wire-log.ts` 静态提取生成；语义摘要待 LLM 补全。

## Coupled files

- ../../shared/redact.js (src/panel/wire-log.ts:17)
- ../acp/jsonrpc.js (src/panel/wire-log.ts:16)

## Contract

### 关键导出

- WireFrame | interface | export interface WireFrame {
- WireRingBuffer | class | export class WireRingBuffer {
- redactWireValue | function | export function redactWireValue(value: unknown): unknown {
- wireFrameLine | function | export function wireFrameLine(frame: WireFrame): string {

### 显著依赖

- ../../shared/redact.js | src/panel/wire-log.ts:17
- ../acp/jsonrpc.js | src/panel/wire-log.ts:16

## Invariants

- 静态骨架仅含可验证事实；细节见符号与依赖索引。
- `src/panel/wire-log.ts` 的模块 ID 由仓库相对路径确定，行号不参与。

@.iflow/index/symbols.md
@.iflow/index/deps.md
