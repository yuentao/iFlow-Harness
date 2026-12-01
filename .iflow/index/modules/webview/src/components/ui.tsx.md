## Responsibility
webview 共享 UI 原语与样式常量集合：按钮、输入框、下拉、开关、对话框、空态等。

## Coupled files
本批次摘录未确认引用方文件。

## Contract
导出 ModalShell、Button、IconButton、TextInput、TextArea、Select、Switch、Checkbox、Dropdown、ConfirmDialog、ImageLightbox 等组件及 BTN、SAVE_BTN 等样式常量。

## Invariants
样式常量集中于此文件，各面板复用同一套类名以避免外观漂移。
