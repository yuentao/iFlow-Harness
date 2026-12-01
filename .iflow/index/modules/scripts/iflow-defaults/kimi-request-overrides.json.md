## Responsibility
kimi-k3 模型的请求参数覆盖默认配置。

## Coupled files
无：摘录未给出引用该配置的文件。

## Contract
version 为 1.0.0。requestOverrides 按 pattern `^kimi-k3(?:$|[-.:])` 匹配。

## Invariants
set 固定 temperature 1、top_p 0.95、presence_penalty 0、frequency_penalty 0。删除 thinking，缺失时补 reasoning_effort=max。
