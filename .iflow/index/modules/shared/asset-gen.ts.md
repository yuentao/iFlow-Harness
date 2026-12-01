## Responsibility
资产卡「AI 生成」的纯文本辅助：构造 prompt、清洗模型输出并补全 frontmatter。
## Coupled files
`prompts/index.js`；`shared/messages.js`；`prompts/asset-gen.md`。
## Contract
导出 `buildAssetGenPrompt(kind, name, requirement)` 与 `normalizeGeneratedAsset(raw, kind, name)`；按 `AssetKind` 生成或补齐 frontmatter。
## Invariants
生成走直连网关，不进 CLI 会话；输出只含 frontmatter 与正文，无围栏或解释。