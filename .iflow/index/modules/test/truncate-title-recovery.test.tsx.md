## Responsibility
钉住截断文本必配 title，且工具输出被裁剪后仍有「复制全部 / 查看完整输出」恢复出口。

## Coupled files
webview/src/components/Composer.tsx、webview/src/components/ApprovalCard.tsx、webview/src/components/MemoryCard.tsx、webview/src/components/MessageList.tsx、shared/messages.ts

## Contract
jsdom 渲染 Composer、ApprovalCard、MemoryCard、BlockView；mock webview/src/store 与 i18n；断言发送消息类型与 aria 关联。

## Invariants
使用 jsdom 环境；每例创建并卸载 React root；载荷被释放的工具卡仍保留恢复出口。
