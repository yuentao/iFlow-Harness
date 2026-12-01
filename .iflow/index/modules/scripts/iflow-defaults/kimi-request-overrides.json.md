## Responsibility
定义匹配 kimi-k3 系列模型的默认请求参数覆盖配置（version 1.0.0）。

## Coupled files
无直接耦合文件（纯静态 JSON 配置文件）。

## Contract
包含 version 与 requestOverrides 数组，配置 pattern、set、delete、setIfMissing。

## Invariants
匹配 ^kimi-k3(?:$|[-.:]) 时强制设置采样参数、删除 thinking 并补全 reasoning_effort=max。