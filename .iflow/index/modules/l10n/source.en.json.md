## Responsibility
定义扩展宿主与 webview 共享的中文到英文多端本地化源映射。

## Coupled files
与 l10n/bundle.l10n.en.json 同属本地化词表。

## Contract
顶层 JSON 对象，值为英文字符串或含 host、webview 字段的对象。

## Invariants
区分端侧文案时使用 host 与 webview 键，并保留占位符。