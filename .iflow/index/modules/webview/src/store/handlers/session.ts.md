# webview/src/store/handlers/session.ts

## Responsibility
处理 snapshot 与 blockPatch，并维护待确认切换逻辑与子会话转录清理。

## Coupled files
shared/messages、shared/super-agent、webview/src/i18n、webview/src/store/handlers/context

## Contract
handleSessionMessage 应用 sanitizeTranscriptBlocks 与 evictBlockPayloads；pruneSuperTranscripts 只保留仍存在的子会话转录。

## Invariants
evictMemo 为以 blocks 数组为键的 WeakMap；evict 在无变化时返回原 state 或原 blocks，保持引用稳定。
