## Responsibility
定义 QQ 通道与平台无关的传输层消息和适配器端口契约，供上层桥接与服务编程使用。

## Coupled files
无；本模块仅定义传输类型，实现者包括 `src/qq/qqbot/adapter.ts`。

## Contract
导出 `ChatType`、`InboundAttachment`、`InboundMessage`、`OutboundMessage`、`SendResult`、`ChannelHealth`、`ChannelAdapter`。

## Invariants
严禁导入 `vscode`；`chatId` 始终为十进制字符串；`timestamp` 规范化为毫秒时间戳。