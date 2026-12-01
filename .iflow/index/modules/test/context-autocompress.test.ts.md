## Responsibility
验证面板空闲自动压缩上下文：注入看板快照、阈值触发、去抖与压缩后状态更新。

## Coupled files
src/panel/panel.js、shared/messages.js、test/vscode-stub.js。

## Contract
构造 ChatPanel 与 PanelServices；mock 压缩调用和 toast；断言 prompt 文本。

## Invariants
首轮注入空看板标记；达到阈值才压缩；压缩期间不重复触发。