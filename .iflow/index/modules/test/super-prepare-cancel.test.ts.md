## Responsibility
回归测试：超流体准备期取消不留下孤儿 worktree 隔离记录。

## Coupled files
- `test/super-prepare-cancel.test.ts`

## Contract
vi.mock `src/panel/worktree.js` 让 createWorktree 挂在门闩上，其余工具保持真实实现。断言取消发生在 worktree 建好、isolation 未写回前的窗口。

## Invariants
