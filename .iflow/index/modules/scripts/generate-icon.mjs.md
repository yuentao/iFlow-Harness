## Responsibility
将 media/iflow.svg 缩放居中并栅格化为 128x128 PNG 扩展图标。

## Coupled files
读取 media/iflow.svg，写入 media/icon.png；依赖 @resvg/resvg-js。

## Contract
无模块导出；作为可执行脚本运行，输出 128px 宽 PNG 并打印字节大小。

## Invariants
replaceChecked 每次 SVG 改写必须命中，否则抛错中止以防静默输出错误图标。