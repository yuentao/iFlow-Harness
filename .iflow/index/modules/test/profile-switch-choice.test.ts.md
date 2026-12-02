# test/profile-switch-choice.test.ts

## Responsibility
端到端测试 `ChatPanel` 的 profile 切换对话流程、凭据解析与保存、内核设置读写。

## Coupled files
`src/panel/panel.js`
`test/profile-switch-choice.test.ts`

## Contract
构造 `ChatPanel` 与假 client，调用 `activateProfile`、`resolveWorkspaceHandshakeCreds`，读写 `iflow.profiles` 密钥与内核设置文件。

## Invariants
切换期间复用 `pendingProfileSwitch` 的 id。凭据优先级由 `resolveWorkspaceHandshakeCreds` 决定。
