## Responsibility
锁定 Composer 提示词档位分段控件：默认「平稳」选中、无模型时仍可见、点「速推」经 updateHostSetting 提交 turbo。

## Coupled files
`webview/src/components/Composer.tsx`、`shared/messages.ts`、`test/helpers/store-mock.ts`

## Contract
jsdom 环境；mock ../webview/src/store 与 ../webview/src/i18n；按 role=radiogroup aria-label「提示词档位」与 role=radio 查找控件。

## Invariants
平稳档不触发额外 prompt 注入；注入由 host 按档位变化决定。