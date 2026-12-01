## Responsibility
验证模态框宽度层级、CSS 变量与宽屏提升契约。
## Coupled files
耦合 ui、styles.css、SettingsModal、OnboardingWizard、MemoryReviewDialog、SuperAgentBoard、MemoryQuickAdd、ProfileSwitchCard。
## Contract
覆盖 --modal-w、--modal-w-wide、--modal-w-settings；ModalShell、ConfirmDialog。
## Invariants
每层保留 16px 视口夹紧；宽对话框在宽面板提升到 settings 层；窄对话框保持 400px。