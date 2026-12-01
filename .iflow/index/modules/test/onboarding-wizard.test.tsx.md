## Responsibility
验证 OnboardingWizard 的连接、模型搜索与保存认证流程。

## Coupled files
无直接耦合文件；渲染向导并模拟 store 与 i18n。

## Contract
覆盖 OnboardingWizard、AuthUiState、saveAuth 消息、updateHostSetting 与 beginPending。

## Invariants
预设连接发送 saveAuth；搜索框过滤模型；向导关闭与打开设置回调被调用。