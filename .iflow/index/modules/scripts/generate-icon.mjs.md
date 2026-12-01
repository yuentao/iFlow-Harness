## Responsibility
从 media/iflow.svg 生成 128x128 透明背景的 media/icon.png。

## Coupled files
media/iflow.svg
media/icon.png

## Contract
改 logo 后运行 `npm run icon` 重跑。先去掉根元素固定宽高，再按 116/128 缩放居中，经 resvg 输出 PNG。

## Invariants
每处 SVG 替换必须实际匹配，否则抛错。扩展图标只接受 PNG。
