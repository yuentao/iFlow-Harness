# test/qq-settings-ui.test.tsx

## Responsibility
QQ 设置面板 React 组件交互测试。覆盖开关、数字输入、策略下拉、允许用户/群表格增删改、确认对话框与键盘操作。

## Coupled files
`webview/src/components/Composer.tsx`, `shared/messages.ts`, `test/qq-settings-host.test.ts`

## Contract
jsdom 环境渲染 Harness。通过 aria-label 定位控件。MemoryIo 作为 QqSettingsIo。

## Invariants
openid 以掩码形式展示。空备注表示拒绝该来源任务。
