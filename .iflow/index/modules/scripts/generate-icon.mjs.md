## Responsibility
从 media/iflow.svg 生成 128x128 透明背景的 media/icon.png 扩展图标。

## Coupled files
media/iflow.svg、media/icon.png。

## Contract
去掉根元素固定宽高；按 116/128 比例在 viewBox 内居中缩放；用 @resvg/resvg-js 渲染并写出 PNG。

## Invariants
每处 SVG 改写必须真实匹配，否则抛错退出；VSCode 扩展图标只接受 PNG；改 logo 后重跑 npm run icon。