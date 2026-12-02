## Responsibility
jsdom 回归：子会话卡片显示委派短描述，而非实时 progress 长文本。

## Coupled files
依赖 `shared/super-agent` 与 `webview/src/components/SuperAgentBoard`；测试 `shortSuperSessionDescription`。

## Contract
校验卡片用 `shortSuperSessionDescription(task)` 生成文案，并为长任务提供展开控件。

## Invariants
长 progress 不平铺进卡片正文；长任务或多行任务的短描述保持稳定。