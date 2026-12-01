## Responsibility
验证面板空闲时自动压缩上下文。

## Coupled files

## Contract
构造 ExtensionContext 与 PanelServices watchers；调用 maybeAutoCompressOnIdle；断言 compress 调用与 toast。

## Invariants
用户文本前注入 child session board 快照；自动压缩受 ceiling 限制；状态回 idle 后继续后续任务。