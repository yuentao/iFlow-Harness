## Responsibility
覆盖 Composer 提示词档位（效率开关）分段控件的渲染与取值。

## Coupled files
`webview/src/components/Composer`, `webview/src/store`, `webview/src/i18n`, `test/helpers/store-mock`, `shared/messages`。

## Contract
用 radiogroup「提示词档位」与 tooltip「档位说明」定位控件；mock store 的 updateHostSetting 断言调用。

## Invariants
默认档位「平稳」选中且 models 为空时控件可见；点「速推」发送 efficiencyMode: "turbo"；「平稳」不注入额外 prompt。