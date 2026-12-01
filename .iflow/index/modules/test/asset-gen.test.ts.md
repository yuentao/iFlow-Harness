# test/asset-gen.test.ts

## Responsibility
验证 buildAssetGenPrompt 与 normalizeGeneratedAsset 的提示词生成和资产规范化行为。

## Coupled files
依赖 shared/ 下 asset-gen 模块及 vitest；树中未展开具体子文件路径。

## Contract
覆盖 command、skill、agent 三类资产提示词模板校验、围栏剥离与 frontmatter 补全。

## Invariants
agent 与 skill 缺失 name 时自动补齐；输出以 frontmatter 开头且不含代码围栏。