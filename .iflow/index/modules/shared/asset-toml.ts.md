## Responsibility
无依赖读取命令 `.toml` 中 `description` 与三引号 `prompt` 两个字段。

## Coupled files
`shared/messages.ts`

## Contract
导出 `parseCommandToml(text): AssetContentFields`；字段缺失或畸形返回 `null`，坏输入不抛异常。

## Invariants
键锚定行首；扫描 `description` 前先遮蔽 `"""…"""` 块；不是通用 TOML 解析器，zod 校验仍是权威。