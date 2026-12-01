## Responsibility
定义 WebView 全局样式与固定暗色设计系统，包含 Tailwind 导入、主题变量和组件规则。
## Coupled files
webview/vite.config.ts
## Contract
通过 @import 引入 tailwindcss，并用 @theme inline 暴露颜色、字体、圆角等 CSS 变量。
## Invariants
颜色使用 oklch；圆角层级为 inner、control、card、overlay、bubble。