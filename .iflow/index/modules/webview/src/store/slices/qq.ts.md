## Responsibility
维护 QQ 远程任务设置、连接状态、接管与授权相关 UI 快照。

## Coupled files
- webview/src/store/types.ts

## Contract
导出 QqSlice 与 createQqSlice；默认 qqSettings 由 pickQqSettingsUi 归一；qqStatus 等初始为 null/空。

## Invariants
qqSettings 独立于 state，snapshot/blockPatch 不覆盖它；待审核用户与二维码/托管状态保存在切片。