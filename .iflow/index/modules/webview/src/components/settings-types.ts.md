## Responsibility
定义设置页子编辑器向设置壳层上报的标题/返回箭头契约：SectionHeader 与 SectionHeaderSetter。

## Coupled files
本批次摘录未确认引用方文件。

## Contract
导出 interface SectionHeader（back、title）与 type SectionHeaderSetter；回调传 { back, title } 表示覆盖标题，传 null 表示清除。

## Invariants
独立成模块，避免 SettingsModal 与 Card 之间的反向类型导入。
