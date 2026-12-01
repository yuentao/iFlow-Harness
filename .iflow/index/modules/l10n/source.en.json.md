## Responsibility
英文文案的单一源，含 host 与 webview 两套取值。

## Coupled files
l10n/bundle.l10n.en.json, scripts/gen-l10n.mjs, webview/src/i18n.ts, .gitattributes

## Contract
值为字符串或 `{ "host": ..., "webview": ... }` 对象；支持 `{0}` 占位符。

## Invariants
是生成字典的唯一来源；LF 换行由 .gitattributes 固定。