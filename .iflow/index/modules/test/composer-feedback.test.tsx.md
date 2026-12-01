## Responsibility
验证 Composer 输入区反馈：暂存文件、@搜索、@文件夹解析、切换中与停止中状态。

## Coupled files

## Contract
mock pending/send/notify；模拟 paste、hostMessage 与键盘事件；断言占位 chip 与按钮状态。

## Invariants
暂存 chip 在宿主回包后替换为真实 chip；pending 时切换按钮禁用；停止中按钮禁用。