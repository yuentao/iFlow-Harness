# scripts/read-changelog.mjs

## Responsibility
读取 CHANGELOG.md 顶部首个版本段落并输出到 GitHub Actions。

## Coupled files
读取 CHANGELOG.md；依赖 node:fs。

## Contract
无导出；通过 GITHUB_OUTPUT 写入 version 与 notes 多行记录。

## Invariants
未匹配到版本条目或摘要为空时退出；诊断信息仅写 stderr。