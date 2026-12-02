# shared/asset-gen.ts

## Responsibility
纯文本助手，支撑资产卡片的「AI 生成」按钮：构建生成提示词，并防御性规整模型返回的内容（去围栏、补 frontmatter）。

## Coupled files

## Contract
- `buildAssetGenPrompt(kind, name, requirement)`: 返回单条 user 消息提示词，通过 `renderPrompt("asset-gen", …)` 渲染。
- `normalizeGeneratedAsset(raw, kind, name)`: 去除代码围栏，必要时补齐 `agent-type`/`name`/`description` 等 frontmatter。

## Invariants
