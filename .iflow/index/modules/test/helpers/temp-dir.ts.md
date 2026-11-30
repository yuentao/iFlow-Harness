# 模块 test/helpers/temp-dir.ts

- 路径: test/helpers/temp-dir.ts
- 符号数: 1

## Responsibility

- 由源文件 `test/helpers/temp-dir.ts` 静态提取生成；语义摘要待 LLM 补全。

## Coupled files

- node:fs/promises (test/helpers/temp-dir.ts:18)
- node:path (test/helpers/temp-dir.ts:19)

## Contract

### 关键导出

- removeTempDir | function | export async function removeTempDir(target: string): Promise<void> {

### 显著依赖

- node:fs/promises | test/helpers/temp-dir.ts:18
- node:path | test/helpers/temp-dir.ts:19

## Invariants

- 静态骨架仅含可验证事实；细节见符号与依赖索引。
- `test/helpers/temp-dir.ts` 的模块 ID 由仓库相对路径确定，行号不参与。

@.iflow/index/symbols.md
@.iflow/index/deps.md
