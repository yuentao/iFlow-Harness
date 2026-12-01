# 模块 src/assets/service.ts

- 路径: src/assets/service.ts
- 符号数: 2

## Responsibility

- 由源文件 `src/assets/service.ts` 静态提取生成；语义摘要待 LLM 补全。

## Coupled files

- ../../shared/asset-toml.js (src/assets/service.ts:12)
- ../../shared/messages.js (src/assets/service.ts:11)
- ../../shared/skill-scan.js (src/assets/service.ts:21)
- ../memory/files.js (src/assets/service.ts:30)
- node:fs (src/assets/service.ts:1)
- node:fs/promises (src/assets/service.ts:2)
- node:path (src/assets/service.ts:3)
- vscode (src/assets/service.ts:4)

## Contract

### 关键导出

- AssetsService | class | export class AssetsService {
- AssetsServiceOptions | interface | export interface AssetsServiceOptions {

### 显著依赖

- ../../shared/asset-toml.js | src/assets/service.ts:12
- ../../shared/messages.js | src/assets/service.ts:11
- ../../shared/skill-scan.js | src/assets/service.ts:21
- ../memory/files.js | src/assets/service.ts:30
- node:fs | src/assets/service.ts:1
- node:fs/promises | src/assets/service.ts:2
- node:path | src/assets/service.ts:3
- vscode | src/assets/service.ts:4

## Invariants

- 静态骨架仅含可验证事实；细节见符号与依赖索引。
- `src/assets/service.ts` 的模块 ID 由仓库相对路径确定，行号不参与。

@.iflow/index/symbols.md
@.iflow/index/deps.md
