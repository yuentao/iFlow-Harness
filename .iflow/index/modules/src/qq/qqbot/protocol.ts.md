## Responsibility
QQBot 鉴权令牌、事件归一化、私聊/群消息与富媒体上传协议构造及解析。

## Coupled files
无（当前摘要截断，未显示内部导入路径）。

## Contract
导出 normalizeQqBotEvent、buildSendPrivateMsg、buildSendGroupMsg、buildUploadRequest。

## Invariants
图片 msg_type 为 2、文件为 3；事件经 normalizeQqBotEvent 与 cleanQqBotContent 归一清洗。