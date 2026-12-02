# test/composer-image-read-error.test.tsx

## Responsibility
图片读取失败的兜底测试：`FileReader.onerror` 必须撤掉空占位槽并提示，不得残留空 data 图片。

## Coupled files
`webview/src/components/Composer.tsx`、`webview/src/components/ui.tsx`、`webview/src/store.ts`、`shared/messages.ts`、`test/helpers/store-mock.ts`

## Contract
用 `FakeFileReader` 替换 `FileReader`，粘贴 files 触发错误路径；断言 chip 撤销与提示。

## Invariants
使用 `initialSessionState` 构造会话；需 jsdom 与 act 环境。
