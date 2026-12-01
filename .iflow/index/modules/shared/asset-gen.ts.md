## Responsibility
资源卡片「AI 生成」按钮背后的纯函数：构建生成提示词并规范化模型输出。

## Coupled files
`shared/messages.ts`、`prompts/index.js`、`prompts/asset-gen.md`、`prompts/asset-gen-nouns.md`、`prompts/asset-gen-contracts.md`

## Contract
导出 `buildAssetGenPrompt(kind, name, requirement)` 与 `normalizeGeneratedAsset(raw, kind, name)`；按 `AssetKind` 补齐 loader 所需 frontmatter。

## Invariants
用户需求原文嵌入不改写；命令模板中的 `{{args}}` 原样保留；只要求文件内容，不含说明与代码围栏。