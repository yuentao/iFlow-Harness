## Responsibility
无依赖读取命令 `.toml` 的 `description` 与三引号 `prompt` 字段，坏输入返回 null。
## Coupled files
`shared/messages.js`（`AssetContentFields`）。
## Contract
导出 `parseCommandToml(text)` 返回 `AssetContentFields`；`description` 取单行，`prompt` 取三引号块。
## Invariants
非通用 TOML 解析器；键锚定行首；先遮蔽 prompt 块再扫 description；不抛异常。