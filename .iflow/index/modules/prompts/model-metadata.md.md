## Responsibility
编译模型元数据（上下文窗口、输入/输出价格、thinking 支持）的提示词模板。只依据 [SOURCES] 填写，源未给出的键一律省略。

## Coupled files
输入未确认直接引用的仓库文件；模板占位符为 {{ids}}、{{sources}}、{{maxEntries}}。

## Contract
输出单个 JSON 对象，仅含 models 数组；每项字段 name、contextWindow、inputPrice、outputPrice、supportsThinking、source，name 取自 API profile。

## Invariants
价格统一 USD/百万 token，外币一律省略不换算；1M=1000000，384K=384000；每模型至多一条，总数不超过 {{maxEntries}}。