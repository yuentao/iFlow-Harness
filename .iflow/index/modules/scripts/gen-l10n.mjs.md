## Responsibility
由单一源 l10n/source.en.json 生成宿主与 webview 两份英文 l10n 产物。

## Coupled files
l10n/source.en.json
l10n/bundle.l10n.en.json
webview/src/i18n.ts

## Contract
导出 Locale、setLocale、t、readSource、buildArtifacts。`node scripts/gen-l10n.mjs` 写入产物；`--check` 生成到临时目录比对，漂移时非零退出。

## Invariants
i18n.ts 的 en 字典为自动生成，不手工编辑。比对前统一换行符。
