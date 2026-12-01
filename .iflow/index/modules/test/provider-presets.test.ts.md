## Responsibility
测试 PROVIDER_PRESETS 的唯一性、链接/说明文本与 matchProviderPreset 规范化。

## Coupled files
shared/provider-presets。

## Contract
断言 id 与 baseUrl 唯一；baseUrl/keyUrl/docsUrl 协议；匹配忽略大小写与尾斜杠。

## Invariants
列表固定为 deepseek/moonshot/zhipu/dashscope/siliconflow/openrouter/ollama；iFlow 平台不得映射。