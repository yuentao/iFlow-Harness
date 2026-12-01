## Responsibility
对账 Super Agent 重试设置在三层的一致性。
## Coupled files
读取 package.json、package.nls.json、package.nls.zh-cn.json；渲染 SettingsModal 组件。
## Contract
校验 iflow.superAgent.maxAttempts 与 iflow.superAgent.dependencyPolicy 的声明、占位与 UI 控件。
## Invariants
两个 NLS 键集合一致；分类拆为「后台任务与并发」「安全与信任」；输入范围与默认值固定。