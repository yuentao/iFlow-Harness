## Responsibility
编译模型元数据（上下文窗口、输入输出价格、思考支持）的提示词模板。

## Coupled files
无直接耦合文件（独立提示词模板）。

## Contract
接收 {{ids}}、{{sources}}、{{maxEntries}}，输出含 models 数组的单 JSON 对象。

## Invariants
仅采信 [SOURCES] 数值；name 原样复制；价格为 USD/1M tokens 且不换算币种。