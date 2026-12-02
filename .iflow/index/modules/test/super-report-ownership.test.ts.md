## Responsibility
宿主侧验证子会话汇报的归属与投递时机：不跨主会话串台、等待提示只统计当前会话、汇报回合让位用户回合。

## Coupled files
`src/panel/panel.ts`、`shared/super-agent.ts`、`shared/messages.ts`、`test/vscode-stub.ts`

## Contract
用假 ExtensionContext 与假 manager 构造 ChatPanel，经 handleWebviewMessage 与内部字段断言投递行为、pendingCount 与 toast。

## Invariants
汇报不插入用户回合准备窗口；扫描缓冲上限为 MAX_SUPER_SCAN_BUFFER_CHARS；裁剪不切断未闭合的委派块载荷。
