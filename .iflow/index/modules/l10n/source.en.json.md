## Responsibility
定义英文翻译源清单，支持同一键按 host 与 webview 分别给出译文。

## Coupled files
l10n/bundle.l10n.en.json。

## Contract
普通键为字符串；生成中、出错等键为含 host 与 webview 的对象。

## Invariants
占位符与中文键保持原样；bundle.l10n.en.json 由该源清单生成。