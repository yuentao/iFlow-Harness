## Responsibility
多模态方案 A 用例：转录图片网格与面板内灯箱（Esc 关闭、方向键切换、焦点归还、仅 `data:image/` src、失败态占位）。

## Coupled files
`webview/src/components/ui`（`ImageLightbox`）、`webview/src/components/MessageList`、`shared/messages`（`initialSessionState`、`Block`、`SessionState`）、`webview/src/store`（mock）、`webview/src/i18n`（mock）。

## Contract
jsdom 环境；`renderMessageList(state)` 与 `renderLightbox(images, index)` 辅助渲染；`thumbnails()`/`dialog()`/`lightboxSrc()`/`press(key)` 查询交互。

## Invariants
只渲染 `data:image/` 开头的 src，模型输出不得触发远程 `<img>` 请求。图片已释放时保留带可访问名的占位。关闭后焦点归还触发元素。