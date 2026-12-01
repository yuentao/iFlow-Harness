## Responsibility
回归测试子会话归档的宿主接线：落盘、重启恢复与看板重建。
## Coupled files
src/panel/panel.js、src/panel/super-store.js、shared/super-agent.js、shared/messages.js、test/vscode-stub.js。
## Contract
覆盖状态变化落盘、恢复主会话取回子会话、历史记录如实标记、归档随会话删除。
## Invariants
使用 readSuperSessionArchive/writeSuperSessionArchive 与 transcript 快照；恢复记录不得谎称进程仍在运行。