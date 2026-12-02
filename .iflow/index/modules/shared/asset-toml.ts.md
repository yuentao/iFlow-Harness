# shared/asset-toml.ts

## Responsibility
极简、无依赖的 command `.toml` 读取器：仅解析 `description = "…"` 与三引号 `prompt = """…"""` 两个字段。

## Coupled files

## Contract
- `parseCommandToml(text)`: 返回 `AssetContentFields`（`description`、`prompt`，缺失为 `null`）。
- 非通用 TOML 解析器；坏输入不抛异常，只返回 `null`。

## Invariants
