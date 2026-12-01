## Responsibility
提供可注入翻译端口与默认恒等翻译。

## Coupled files
无已确认的其它仓库相对耦合路径。

## Contract
导出 `QqTranslate` 与 `identityTranslate`。

## Invariants
默认保留中文原文并按 `{n}` 替换参数；零 vscode 依赖。