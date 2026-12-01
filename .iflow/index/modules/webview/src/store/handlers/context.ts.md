# webview/src/store/handlers/context.ts

## Responsibility
定义宿主消息处理器的上下文接口与返回约定，供各领域处理器共享。

## Coupled files
shared/messages、webview/src/store/types

## Contract
HandlerCtx 暴露 get、set、clearPendingTimer、requestResync；HostMessageHandler = (ctx, msg) => boolean。

## Invariants
处理器是纯分发目标；返回 true 表示认领该消息（含认领后拒绝），返回 false 表示不归属本域。
