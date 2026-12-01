## Responsibility
端到端探针：验证 IFLOW_WS_ENGINES=bing 走抓取链，工具输出含 Searched web 标记且无 90402 鉴权拒绝文本。

## Coupled files
test/fixtures/probe-usage-report.mjs

## Contract
IFLOW_CLI_ENTRY 指定入口；硬超时 240s；需要 ~/.iflow/settings.json 凭据；agent→client 请求一律回 cancelled。

## Invariants
IFLOW_WEB_SEARCH=0 时回退上游路径，仅记录不断言；session/update 只携带 returnDisplay 文本。
