## Responsibility
回归超流体模型下拉专用通道的 store 侧闭环：requestId 配对、迟到回包丢弃、Profile 指针变化作废旧列表。
## Coupled files
`webview/src/store`、`shared/messages`
## Contract
mock acquireVsCodeApi 捕获 webview→host 消息；applyHostMessage 处理 superProfileModels；dev 预览 mock host 语义。
## Invariants
回包只在 requestId 与最近一次请求配对时入库；活动 Profile 名解析失败不放行迟到回包；指针一变旧列表作废。