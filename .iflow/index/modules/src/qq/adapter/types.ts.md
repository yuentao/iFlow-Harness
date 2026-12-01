## Responsibility
QQ 通道的平台无关端口：入站/出站消息、附件、发送结果与适配器契约。

## Coupled files
src/qq/qqbot/adapter.ts 实现 ChannelAdapter。

## Contract
导出 ChatType、InboundAttachment、InboundMessage、OutboundMessage、SendResult、ChannelHealth、ChannelAdapter。

## Invariants
adapter 层仅做传输转换，不 import vscode；入站 text 已剥离媒体段；时间戳为毫秒。