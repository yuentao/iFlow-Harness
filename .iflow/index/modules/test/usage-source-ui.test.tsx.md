## Responsibility
jsdom 验收测试：核对用量 chip 的占用条、成本、输入/输出拆分前缀与 tooltip 来源行。

## Coupled files
shared/messages、webview/src/components/Composer、webview/src/store、webview/src/i18n。

## Contract
mock useChat 与 i18n；渲染 SessionUsageChip，断言带 [title] 的 chip 文本与 title 内容。

## Invariants
按 UsageNumberSource 逐项用例；缺失来源显示 ? 或「来源未知」，不默认标为权威。