## Responsibility
提供 VS Code l10n 英文运行时翻译包，将中文 UI 文案映射为英文。

## Coupled files
l10n/source.en.json。

## Contract
键为中文源文案；值为英文翻译；保留 {0}、{1} 等占位符。

## Invariants
键集合与源清单对应；host 与 webview 差异在源清单中拆分。