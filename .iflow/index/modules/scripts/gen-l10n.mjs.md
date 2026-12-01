## Responsibility
从 l10n/source.en.json 生成英文 l10n 产物：l10n/bundle.l10n.en.json 与 webview/src/i18n.ts。

## Coupled files
l10n/source.en.json、l10n/bundle.l10n.en.json、webview/src/i18n.ts。

## Contract
默认写入两个产物；--check 在临时目录生成并比对，漂移时非零退出；导出 setLocale、t、readSource、buildArtifacts。

## Invariants
i18n.ts 的 en 字典自动生成，禁止手改；改源后运行 npm run l10n:gen；仅 en locale 用字典，其余回落键本身。