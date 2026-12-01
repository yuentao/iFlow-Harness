## Responsibility
验证图片读取失败时撤掉空占位槽并提示。

## Coupled files

## Contract
用 FakeFileReader 触发 onerror；pasteFiles 注入文件；settle 等待异步读取。

## Invariants
FileReader.onerror 不得留下 data 为空的破图；发送时空槽会被过滤。