## Responsibility
渲染回合结束建议：加载 pill 与候选词 chips；点击填入输入框。
## Coupled files
无已确认的同批文件耦合；依赖由导入声明给出。
## Contract
导出 ComposerSuggestionsProps、ComposerSuggestions；props 含 suggestions、suggestionsLoading、onApply。
## Invariants
suggestionsLoading 且无候选时显示加载 pill；remoteTakeover 时隐藏；关闭按钮才收起。