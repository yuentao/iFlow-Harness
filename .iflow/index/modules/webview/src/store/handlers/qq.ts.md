# webview/src/store/handlers/qq.ts

## Responsibility
处理 QQ 远程任务域的宿主消息。

## Coupled files
webview/src/store/handlers/context

## Contract
handleQqMessage 处理 qqSettings、qqStatus、qqTakeoverState、qqPendingUsers、qqLoginQr、qqManagedStatus；匹配时写 store 并返回 true。

## Invariants
这些消息走独立通道、不参与快照投影，一律直接替换；其他类型返回 false。
