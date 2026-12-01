## Responsibility
维护 i18n 单一源与宿主/webview 英文文案。
## Coupled files
l10n/bundle.l10n.en.json, scripts/gen-l10n.mjs, webview/src/i18n.ts, .gitattributes
## Contract
值可为字符串或按 host/webview 分组的对象。
## Invariants
单一源使用 LF；生成字典由脚本派生，不手改。