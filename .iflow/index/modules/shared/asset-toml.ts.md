## Responsibility
无依赖地读取命令 .toml 中卡片可见的两个字段：单行 description 与三引号 prompt。

## Coupled files
- shared/messages.ts — AssetContentFields 类型来源。

## Contract
导出 parseCommandToml(text): AssetContentFields；字段缺失或畸形返回 null，不抛异常。

## Invariants
两个键均锚定行首；扫描 description 前先把三引号区块空白化，保留换行以维持行锚。
