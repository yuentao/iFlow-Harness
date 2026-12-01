# webview/src/store/handlers/super.ts

## Responsibility
处理 Super Agent 子会话转录、残留清理握手与配置模型列表回包。

## Coupled files
shared/messages、webview/src/store/handlers/context

## Contract
handleSuperMessage 处理 superTranscript、superResidueConfirm、superResidueList、superProfileModels；命中即返回 true。

## Invariants
过期 requestId 回包被认领但丢弃；转录经 sanitizeTranscriptBlocks 规范化并按 EVICT_KEEP_BLOCKS 截断。
