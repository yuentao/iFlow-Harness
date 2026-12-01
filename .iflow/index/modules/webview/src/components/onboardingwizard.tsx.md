## Responsibility
首次运行向导；三步连接模型服务、选择模型、完成。
## Coupled files
- webview/src/components/SettingsModal.tsx
## Contract
导出 `OnboardingWizard`；接收 `auth`、`onClose`、`onOpenSettings`。
## Invariants
步骤固定为 connect、model、done；模型搜索至少 8 个模型才显示。