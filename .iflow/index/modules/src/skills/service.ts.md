# 模块 src/skills/service.ts

- 路径: src/skills/service.ts
- 符号数: 2

## Responsibility

- 由源文件 `src/skills/service.ts` 静态提取生成；语义摘要待 LLM 补全。

## Coupled files

- ../../shared/skill-scan.js (src/skills/service.ts:9)
- ../memory/files.js (src/skills/service.ts:4)
- node:fs (src/skills/service.ts:1)
- node:fs/promises (src/skills/service.ts:2)
- node:path (src/skills/service.ts:3)

## Contract

### 关键导出

- resolveSkill | function | export async function resolveSkill(
- scanSkills | function | export async function scanSkills(roots: readonly SkillRoot[]): Promise<SkillEntry[]> {

### 显著依赖

- ../../shared/skill-scan.js | src/skills/service.ts:9
- ../memory/files.js | src/skills/service.ts:4
- node:fs | src/skills/service.ts:1
- node:fs/promises | src/skills/service.ts:2
- node:path | src/skills/service.ts:3

## Invariants

- 静态骨架仅含可验证事实；细节见符号与依赖索引。
- `src/skills/service.ts` 的模块 ID 由仓库相对路径确定，行号不参与。

@.iflow/index/symbols.md
@.iflow/index/deps.md
