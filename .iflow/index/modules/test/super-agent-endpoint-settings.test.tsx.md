## Responsibility
超流体独立指针 `iflow.superAgentProfile` / `iflow.superAgentModel` 的声明、双语占位与设置页 UI 对账。

## Coupled files
- package.json
- package.nls.json
- webview/src/components/SettingsModal.tsx
- shared/messages.ts

## Contract
设置经 `setHostSettings` 写回；模型候选经 `refreshSuperProfileModels` 与 `superProfileModels` 通道拉取。

## Invariants
当前值不在候选列表时补占位项；空串走回退链；拉取失败显式呈现错误。