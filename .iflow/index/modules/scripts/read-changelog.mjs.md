## Responsibility
读取 CHANGELOG.md 顶部版本段并输出 GitHub Actions outputs。

## Coupled files
CHANGELOG.md 提供版本标题与发布摘要。

## Contract
输出 version 与 notes；无版本条目或摘要时以非零码退出。

## Invariants
只取首个版本标题段；诊断写 stderr，GITHUB_OUTPUT 写 key/heredoc。