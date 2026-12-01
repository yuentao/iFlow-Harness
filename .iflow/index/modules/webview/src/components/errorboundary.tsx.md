## Responsibility
React 渲染错误边界；显示页面或内联回退，并支持自动/手动重试。
## Coupled files
无已确认的同批文件耦合；依赖由导入声明给出。
## Contract
导出 ErrorBoundary 类；Props 含 children、resetKey、variant；State 保存 error。
## Invariants
同错误重试/日志按 RETRY_COOLDOWN_MS 与 LOG_THROTTLE_MS 节流；resetKey 变化触发自愈。