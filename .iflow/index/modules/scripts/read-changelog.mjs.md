## Responsibility
读取 CHANGELOG.md 最顶部版本小节，并写出 GitHub Actions 输出。

## Coupled files
- CHANGELOG.md 为解析输入。

## Contract
读取环境变量 GITHUB_OUTPUT；输出 version 与 notes（CHANGELOG_NOTES_EOF heredoc）；无版本条目时 process.exit(1)。

## Invariants
诊断信息写 stderr，避免污染 GITHUB_OUTPUT；用索引切片而非多行 lookahead，防止多行摘要被截断。