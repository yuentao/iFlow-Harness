## Responsibility
Kimi 模型请求覆盖默认配置：按 pattern 匹配模型 id 并设置采样参数。

## Coupled files
输入未确认读取该文件的代码路径。

## Contract
结构含 version、requestOverrides 数组；每条含 pattern、set、delete、setIfMissing；当前匹配 ^kimi-k3(?:$|[-.:])。

## Invariants
匹配后 temperature=1、top_p=0.95、presence_penalty=0、frequency_penalty=0；删除 thinking；缺失时补 reasoning_effort=max。