# l10n/bundle.l10n.en.json

## Responsibility
打包后的英文本地化消息包：键为中文源串，值为英文译文，含 `{0}` 等占位符。

## Coupled files
`l10n/source.en.json`, `package.nls.json`

## Contract
扁平 JSON：一个键对应一个英文字符串。键为中文原文，值为英文译文，保留占位符。

## Invariants
键必须与 `l10n/source.en.json` 对应。`正在压缩`、`出错` 等在此为扁平字符串，源文件可为 `{host, webview}` 对象。
