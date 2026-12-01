# 模块 src/panel/attachments.ts

- 路径: src/panel/attachments.ts
- 符号数: 5

## Responsibility

- 由源文件 `src/panel/attachments.ts` 静态提取生成；语义摘要待 LLM 补全。

## Coupled files

- node:fs/promises (src/panel/attachments.ts:19)
- node:os (src/panel/attachments.ts:17)
- node:path (src/panel/attachments.ts:18)

## Contract

### 关键导出

- ATTACHMENT_TMP_MAX_AGE_MS | const | export const ATTACHMENT_TMP_MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000;
- ATTACHMENT_TMP_ROOT | const | export const ATTACHMENT_TMP_ROOT = path.join(os.tmpdir(), "iflow-harness-attachments");
- attachmentSessionDir | function | export function attachmentSessionDir(sessionId: string): string {
- base64DecodedByteLength | function | export function base64DecodedByteLength(base64: string): number {
- sweepStaleAttachmentDirs | function | export async function sweepStaleAttachmentDirs(options?: {

### 显著依赖

- node:fs/promises | src/panel/attachments.ts:19
- node:os | src/panel/attachments.ts:17
- node:path | src/panel/attachments.ts:18

## Invariants

- 静态骨架仅含可验证事实；细节见符号与依赖索引。
- `src/panel/attachments.ts` 的模块 ID 由仓库相对路径确定，行号不参与。

@.iflow/index/symbols.md
@.iflow/index/deps.md
