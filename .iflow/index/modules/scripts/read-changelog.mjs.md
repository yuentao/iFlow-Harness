## Responsibility
读取 CHANGELOG.md 最顶部版本段落并写入 GitHub Actions 输出 `version` 与 `notes`。

## Coupled files
- `CHANGELOG.md`

## Contract
导出 CLI 脚本（无导出符号）；通过 `GITHUB_OUTPUT` 写入 `version=...` 与 heredoc 形式 `notes`。无版本条目时以非零码退出。

## Invariants