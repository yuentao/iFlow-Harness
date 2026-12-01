## Responsibility
解析受管记忆段落、打分并生成归档计划。

## Coupled files
gpt-tokenizer；其余 import 目标在摘录中被截断。

## Contract
导出 parseManagedFacts、factFingerprint、estimateMarkdownTokens、normalizeFactText 及计划相关类型。

## Invariants
只处理 "## iFlow Added Memories" 段落；CJK 字符与其余字符分别估算 token。