## Responsibility
根组件，组织聊天状态、会话列表、错误横幅、设置/引导入口与主题同步。
## Coupled files
未在摘录中确认直接耦合的已变更文件。
## Contract
导出 App；从 useChat 读取状态；渲染主界面并处理会话重命名/删除等交互。
## Invariants
不直接修改宿主状态；主题跟随 editorTheme 与 hostSettings.theme。