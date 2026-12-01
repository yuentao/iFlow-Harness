## Responsibility
覆盖残留清单新协议在 store 侧的请求、配对、处置与刷新闭环。
## Coupled files
## Contract
`requestSuperResidueList` 带自增 requestId；仅匹配回包入库；`superResidueHandle` 原样回传 confirmToken 并刷新清单。
## Invariants
迟到旧清单丢弃；令牌缺失时提示并重新请求；确认框 confirmed=true 且看板请求过清单时刷新一次。