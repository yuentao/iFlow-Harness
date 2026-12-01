## Responsibility
锚定 QQ 消息固定走主会话的纯编排语义。

## Coupled files

## Contract
入站即回「已排队（第 N 位）」；主会话忙时排队、空闲后按 FIFO 逐条注入；结果只回本轮；重启后排队项提示重发。

## Invariants