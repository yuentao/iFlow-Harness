## Responsibility
从单一英文翻译源生成宿主与 webview 的本地化产物，并支持漂移检查。

## Coupled files
读取 l10n/source.en.json，生成 l10n/bundle.l10n.en.json 与 webview/src/i18n.ts。

## Contract
导出 readSource() 与 buildArtifacts(source)；支持 CLI --check 模式。

## Invariants
中文键作回退语言；支持 host/webview 分别覆盖；--check 比较规范化换行后是否一致。