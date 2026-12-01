## Responsibility
验证图片读取失败兜底：FileReader.onerror 撤掉空占位槽并提示，不残留空 data 图片。

## Coupled files
webview/src/components/Composer、shared/messages、webview/src/components/ui。

## Contract
FakeFileReader 触发 onerror；断言占位槽移除与通知调用。

## Invariants
读取失败不产生可发送图片；错误提示只触发一次；空槽不留在输入区。