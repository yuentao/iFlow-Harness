## Responsibility
提供英文本地化 bundle，键为中文源串，值为英文译文。
## Coupled files
l10n/source.en.json。
## Contract
供 VS Code l10n 运行时读取；覆盖 UI、审批、图片、diff、设置等消息。
## Invariants
键集合与 source.en.json 对应；译文保留 {0} 等占位符。