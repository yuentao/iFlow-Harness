## Responsibility
覆盖图片读取失败兜底：FileReader.onerror 撤掉空占位槽并提示。

## Coupled files
`webview/src/components/Composer`, `webview/src/store`, `webview/src/i18n`, `webview/src/components/ui`, `test/helpers/store-mock`, `shared/messages`。

## Contract
用 FakeFileReader 替换 globalThis.FileReader 触发 onerror；paste 事件注入图片文件。

## Invariants
输入区不残留 data 为空的破图；失败经 notify 提示。