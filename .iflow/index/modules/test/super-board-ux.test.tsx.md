## Responsibility
jsdom UX 回归：看板动作可见性、色调、忙态、术语、窄屏与重试 tooltip。

## Coupled files
依赖 `shared/super-agent` 与 `webview/src/components/SuperAgentBoard`；mock store 与 i18n。

## Contract
校验对话框、chip、标签、排队耗时、重试 tooltip 与合并/中断确认流程。

## Invariants
关键事实不依赖 hover；确认框拦截破坏性操作；忙态色调与术语稳定。