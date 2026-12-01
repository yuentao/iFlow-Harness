## Responsibility
提供英文本地化源文件，按 host/webview 区分部分译文。
## Coupled files
l10n/bundle.l10n.en.json。
## Contract
键为中文源串；部分值为 {host, webview} 对象；其余为字符串。
## Invariants
与 bundle.l10n.en.json 保持键对应；占位符 {0} 保留。