## Responsibility
验证转录图片网格与面板内灯箱的渲染和交互。

## Coupled files
webview/src/components/ui、webview/src/components/MessageList、shared/messages。

## Contract
渲染 ImageLightbox 与 MessageList；断言 Esc 关闭、方向键切换、焦点归还。

## Invariants
仅渲染 data:image/ 开头 src；缩略图与大图有 onError 失败态；释放图保留占位与可访问名。