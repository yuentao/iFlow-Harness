## Responsibility
对账两项 Super Agent 设置的 manifest 声明、本地化占位与设置页 UI 三层一致性。

## Coupled files
- `package.json`
- `package.nls.json`
- `package.nls.zh-cn.json`
- `webview/src/components/SettingsModal.tsx`
- `shared/messages.ts`
- `test/helpers/store-mock.ts`

## Contract
读取 package.json 的 contributes.configuration 与两份 nls 文件，用 jsdom 渲染 SettingsModal 并断言控件存在。

## Invariants
使用 `test/helpers/store-mock.ts` 的完整 ChatStore 表面 mock；需要补齐 ResizeObserver 与 scrollIntoView 垫片。