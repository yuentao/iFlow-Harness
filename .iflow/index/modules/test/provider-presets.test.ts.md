# test/provider-presets.test.ts

## Responsibility
校验 `PROVIDER_PRESETS` 的 id 与端点唯一、链接可分享、`matchProviderPreset` 归一化匹配。

## Coupled files
`shared/provider-presets.ts`

## Contract
导入 `PROVIDER_PRESETS` 与 `matchProviderPreset`。断言七家第三方提供商的 id 顺序与匹配行为。

## Invariants
已下线的 iFlow 开放平台不在预设中且不被匹配。已保存的自定义端点不被映射或改写。
