# l10n/source.en.json

## Responsibility
英文源本地化表：键为中文原文，值为英文译文；宿主与 webview 文案不同时用 `{host, webview}` 对象。

## Coupled files
`l10n/bundle.l10n.en.json`

## Contract
值类型为字符串或含 `host`、`webview` 字段的对象。保留 `{0}`、`{1}` 等占位符。

## Invariants
`bundle.l10n.en.json` 由本文件扁平化生成，键集合与本文件一致。
