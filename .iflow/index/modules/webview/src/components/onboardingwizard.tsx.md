## Responsibility
首次运行向导。三步连接模型、选择模型、完成。校验凭据并保存。

## Coupled files
摘录未显示同批文件引用。

## Contract
导出 `OnboardingWizard`。接收 `auth`、`onClose`、`onOpenSettings`。使用 `validateAuthForm` 与 `PROVIDER_PRESETS`。步骤为 `connect`、`model`、`done`。

## Invariants
每屏一个决策。模型搜索在 8 个以上显示。凭据保存前校验。完成页可打开设置外观。