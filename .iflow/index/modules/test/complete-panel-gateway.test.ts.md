## Responsibility
在面板叶子端到端验证 ChatPanel.completeInternalPrompt 经共享工厂把请求送达真实本地网关。

## Coupled files
`src/panel/panel.ts`

## Contract
构造 PanelServices、makeContext 与 makeWatchers，捕获请求体，断言 internal prompt 请求正文与模型字段。

## Invariants
afterEach 关闭全部 openServers。使用 mkdtemp 临时存储目录并在结束时清理。