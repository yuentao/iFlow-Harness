## Responsibility
回归测试超流体模型下拉 store 侧通道，校验请求/回包配对与指针失效。
## Coupled files
导入 shared/messages、webview/src/store；用 jsdom 与 vi 装桩 acquireVsCodeApi。
## Contract
无导出；覆盖 refreshSuperProfileModels 与 superProfileModels 的 requestId 配对、迟到回包丢弃、dev mock host 回包。
## Invariants
回包仅在 id 等于最近一次请求时入库；指针变化立即作废旧列表；空串回包可解析活动 Profile。