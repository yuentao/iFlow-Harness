## Responsibility
端到端冒烟脚本：驱动 SuperAgentManager 与 ACP 客户端，验证超级代理委派、worktree 与集成报告链路。

## Coupled files
prompts/system-prompt.md

## Contract
--keep 保留临时仓库；--stage1 <秒> 限制首阶段；读取 ~/.iflow/settings.json 的 apiProfiles 凭据。

## Invariants
文件修改型工具调用必须落在 .iflow/super/worktrees 内；completed 子代理必须带 integration；主仓库保持干净。
