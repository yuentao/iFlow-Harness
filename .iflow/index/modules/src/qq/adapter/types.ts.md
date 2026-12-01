## Responsibility
定义 QQ 通道平台无关的端口类型、消息形状与健康检查契约。

## Coupled files
输入未列出可确认的耦合文件路径。

## Contract
导出 ChatType、InboundMessage、OutboundMessage、SendResult、ChannelHealth、ChannelAdapter。

## Invariants
adapter 层仅做传输转换且不导入 vscode；附件 url 与 fileId 均可选。