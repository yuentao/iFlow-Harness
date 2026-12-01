## Responsibility
宿主侧管理 CLI 用户级资产：自定义命令、子代理与技能。

## Coupled files
`shared/asset-toml.js`、`shared/messages.js`、`shared/skill-scan.js`、`src/memory/files.js`。

## Contract
导出 AssetsServiceOptions、AssetsService；AssetsService 扫描并读写命令/子代理/技能。

## Invariants
资产名匹配 `^[A-Za-z0-9][A-Za-z0-9_-]*$`；命令扫描上限 200，深度 8。