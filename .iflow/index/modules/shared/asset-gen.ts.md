## Responsibility
资产卡「AI 生成」按钮的纯逻辑：构建单条生成提示，并规范化模型返回的资产文本。

## Coupled files
- shared/messages.ts — AssetKind 类型来源。

## Contract
导出 buildAssetGenPrompt(kind, name, requirement) 与 normalizeGeneratedAsset(raw, kind, name)。

## Invariants
生成结果先去代码围栏，再补齐 command/agent/skill 各自必需的 frontmatter；空回答回退到合法模板。
