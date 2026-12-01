## Responsibility
提供扩展宿主英文 l10n bundle。
## Coupled files
l10n/source.en.json, scripts/gen-l10n.mjs, .gitattributes
## Contract
由单一源生成，键为中文原文，值为英文译文。
## Invariants
生成文件使用 LF；npm run l10n:check 校验字节一致。