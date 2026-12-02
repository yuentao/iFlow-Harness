## Responsibility
jsdom 界面测试：看板面板、时间线轨道与布局测量。

## Coupled files
依赖 `webview/src/components/SuperAgentBoard`；mock store 与 i18n；stub 时间线布局尺寸。

## Contract
校验面板展开、时间线图标/标签、`data-timeline` 属性、视口/轨道布局与 aria 标签。

## Invariants
时间线节点保持固定间距、内边距与当前步居中；重测后布局保持。