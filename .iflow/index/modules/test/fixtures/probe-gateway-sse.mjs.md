## Responsibility
直连网关 SSE 探针：读取本机配置的 profile，向 /chat/completions 发送改写模板请求并打印流事件。
## Coupled files
无仓库内耦合；依赖本机配置。
## Contract
支持 --profile、--draft、--plain；构造 enhance 模板；POST /chat/completions，stream:true；解析 data: 行与 [DONE]。
## Invariants
API key 不打印；逐事件打印 delta keys、finish_reason 与预览；使用 http/https 按 URL 协议选择。