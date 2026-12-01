## Responsibility
验证超流体模型下拉专用通道的 store 侧闭环。覆盖请求 id 配对、迟到回包丢弃与 Profile 指针变化。
## Coupled files
耦合 useChat store 与 shared/messages 的消息类型。
## Contract
请求带自增 requestId。回包仅在 id 与最近一次请求配对时入库。空串解析为活动 Profile。
## Invariants
旧回包一律丢弃。Profile 指针变化立即作废旧列表。回包不落到未处理消息 warn。