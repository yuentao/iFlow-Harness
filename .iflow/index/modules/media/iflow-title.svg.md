# media/iflow-title.svg

## Responsibility
编辑器标题图标 SVG：logo 缩放至 75% 并居中，使 16px 图标槽内渲染尺寸与 VSCode codicons 一致。

## Coupled files
`package.json`

## Contract
`viewBox` 与 `width`/`height` 均为 `0 0 160 160`。内容为单个 `<g transform="translate(20 20) scale(0.75)">` 包裹的 path，填充 `#675cff`。

## Invariants
无脚本、无外部引用。注释说明其为编辑器标题图标变体。
