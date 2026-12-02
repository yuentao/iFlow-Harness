# test/composer-feedback.test.tsx

## Responsibility
对话区输入反馈的 jsdom 测试：暂存 chip、@文件搜索中、@文件夹解析中、模式/模型/思考强度切换 Loading、停止中状态。

## Coupled files
`webview/src/components/Composer.tsx`、`webview/src/components/ui.tsx`、`webview/src/store.ts`、`shared/messages.ts`、`test/helpers/store-mock.ts`

## Contract
调用 `stageFiles`、`searchFiles`、`resolveContext`、`sendPrompt`；`beginPending` 控制 pending；宿主回包恢复按钮状态。

## Invariants
使用 `createStoreMock` 与自定义 `t` 展开 `{i}` 占位。需 jsdom 环境与 act 环境声明。
