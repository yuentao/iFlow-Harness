## Responsibility
资产卡片「AI 生成」纯函数辅助模块，生成单轮补全提示词并规范化模型输出。

## Coupled files
`prompts/asset-gen.md`、`prompts/asset-gen-nouns.md`、`prompts/asset-gen-contracts.md`

## Contract
导出 buildAssetGenPrompt 与 normalizeGeneratedAsset；依赖 promptKey/renderPrompt 与 AssetKind。

## Invariants
不走 CLI 会话；空 name 回退为 "generated"；剥离外层代码围栏并保证合法 frontmatter。