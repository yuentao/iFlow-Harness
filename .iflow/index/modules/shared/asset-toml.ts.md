## Responsibility
无外部依赖的命令 .toml 极简读取器，提取 description 与 prompt 字段。

## Coupled files
无已验证同仓路径（仅导入 ./messages.js 的 AssetContentFields）。

## Contract
导出 parseCommandToml(text)，返回含 description 与 prompt 的 AssetContentFields。

## Invariants
仅匹配行首键；先屏蔽 """…""" 再匹配 description；非法或非字符串输入不抛错，缺省返回 null。