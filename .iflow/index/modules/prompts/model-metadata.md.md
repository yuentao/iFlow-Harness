## Responsibility
模型元数据汇总提示词模板。指示按 [SOURCES] 填写上下文窗口、价格与 thinking 支持，输出单个 JSON 对象。

## Coupled files
无：摘录未给出耦合路径，模板由宿主注入 {{ids}} 与 {{sources}}。

## Contract
占位符 {{ids}}、{{sources}}、{{maxEntries}}。输出单键 models 数组，项含 name、contextWindow、inputPrice、outputPrice、supportsThinking、source。

## Invariants
只用来源事实，不猜测。name 逐字取自 API profile 列表。CNY 等外币价格不换算，直接省略价格字段。
