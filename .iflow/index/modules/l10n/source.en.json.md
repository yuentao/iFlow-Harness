## Responsibility
English localization source bundle preserving Chinese keys and supporting host/webview-specific variants.
## Coupled files
`l10n/bundle.l10n.en.json`.
## Contract
Maps each source key to English text or a `{ host, webview }` object.
## Invariants
Placeholders such as `{0}` remain intact; variants distinguish host and webview strings.