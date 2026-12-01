## Responsibility
验证通知文本清理、平台通知参数与可执行文件路径。

## Coupled files
无直接耦合文件；测试 os-notify 导出。

## Contract
覆盖 sanitizeNotifyText、buildTerminalNotifierArgs、buildSnoreToastArgs、MAX_NOTIFY_CHARS 等。

## Invariants
文本剥离 ANSI、折叠换行并按 MAX_NOTIFY_CHARS 截断；Windows 使用 SnoreToast 短标志与 -silent。