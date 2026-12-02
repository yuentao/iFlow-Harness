## Responsibility
首次运行向导：连接服务 → 选择模型 → 完成，三步一屏一个决策。

## Coupled files
- `shared/provider-presets.ts`
- `shared/messages.ts`
- `webview/src/components/ui.tsx`
- `webview/src/components/SettingsModal.tsx`

## Contract
- 导出 `OnboardingWizard({ auth, onClose, onOpenSettings })`。
- 使用 `validateAuthForm` 校验表单，`matchProviderPreset` 匹配预设。

## Invariants