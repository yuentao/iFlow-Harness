## Responsibility
扩展宿主侧英文文案字典，由单一源生成。

## Coupled files
l10n/source.en.json, scripts/gen-l10n.mjs, .gitattributes

## Contract
键为中文原文，值为英文译文；支持 `{0}` 占位符。

## Invariants
由 gen-l10n.mjs 生成；`npm run l10n:check` 按字节校验；换行必须为 LF。