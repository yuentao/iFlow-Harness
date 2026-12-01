## Responsibility
End-to-end smoke probe for SuperAgentManager: main turn delegates tasks, sub-agents run, integration and report flows checked.

## Coupled files
Loads dist/src/acp/client.js, cli-locator.js, complete.js, dist/src/panel/super-agent.js, prompts/system-prompt.md.

## Contract
Creates temp git repo, runs main turn, spawns sub-agents, waits up to 20 min, asserts terminal/integrated, runs report.

## Invariants
--keep retains temp repo; --stage1 limits stages; FILE_MUTATING_TOOLS are filtered from sub-agent attachments.