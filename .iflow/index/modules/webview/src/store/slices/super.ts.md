## Responsibility
管理子会话转录、Super 残留确认/清单与 profile 模型请求状态。

## Coupled files
- webview/src/store/runtime.ts
- webview/src/store/types.ts

## Contract
导出 SuperSlice 与 createSuperSlice；提供 respondSuperResidueConfirm、requestSuperResidueList、handleSuperResidueAction、requestSuperProfileModels。

## Invariants
superTranscripts 走独立 superTranscript 通道；请求 id 配对回包；确认前同步清空避免重复应答。