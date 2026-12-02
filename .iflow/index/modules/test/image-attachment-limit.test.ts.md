## Responsibility
验证图片附件两个上限以原图字节数为准：`MAX_IMAGE_ATTACHMENT_BYTES`=8MB 拒绝打开、`ATTACHMENT_IMAGE_MAX_BYTES`=5MB 降级为文件附件。

## Coupled files
`src/panel/panel.js`（`ChatPanel`、`PanelServices`）、`src/panel/attachments.js`（`base64DecodedByteLength`）、`test/vscode-stub.js`（`setConfigOverrides`）。

## Contract
用真实 base64 编码构造边界数据；`makeContext(storageDir)` 造 `ExtensionContext`；`makeWatchers()` 造空 watcher；`imageDataUrl(rawBytes, mime)` 造 data URL。

## Invariants
断言换算后的原图字节数而非 base64 字符串长度。`OPEN_LIMIT`=8MB、`DEGRADE_LIMIT`=5MB 为测试镜像常量。临时存储目录在用例后清理。