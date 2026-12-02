## Responsibility
验证 Webview QQ 设置面板：启用开关、并发/速率输入、策略菜单、访问名单编辑与确认弹窗。

## Coupled files
使用 `QqSettingsIo`、`QqSettingsValue`、`QqSettingsPatch` 类型；操作 React DOM。

## Contract
通过 aria-label 操作开关、数字输入、菜单、访问表与确认弹窗，并断言补丁回调。

## Invariants
访问表支持编辑/删除备注；删除需确认；输入变更触发补丁。