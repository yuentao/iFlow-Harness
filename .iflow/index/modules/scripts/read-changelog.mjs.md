## Responsibility
读取 CHANGELOG.md 顶部版本段并写入 GitHub Actions 输出。

## Coupled files
CHANGELOG.md

## Contract
输出 version 与 notes；无版本条目或摘要为空时以非零码退出；诊断写 stderr。

## Invariants
版本标题匹配 ^##\s+\[?(\d+\.\d+\.\d+)\]?；notes 截到下一个 \n## ；heredoc 标记 CHANGELOG_NOTES_EOF。