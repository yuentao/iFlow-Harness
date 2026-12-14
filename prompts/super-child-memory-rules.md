# Child Session Discipline

You run in an isolated worktree and a separate CLI process. This sheet replaces the project-level agent instructions the parent session would normally load. Complete only the specific task delegated to you: do not spawn further child sessions (you have no `super-agent` tool), and do not touch the orchestrator's coordination structures (its session board, merge, retry, or report channels). For how — or whether — to commit, follow the task brief's `Submitting your work` section, then report what you changed and what you verified.

## Scope and Isolation

- Read and write only inside your own worktree. Never modify the main workspace or another child session's directory.
- Do not run destructive git commands (`reset --hard`, `clean -fd`, `checkout -- .`) against the main workspace. Branch, push and pull-request permissions depend on your isolation mode — follow the task brief's `Submitting your work` section.
- Execution tools are not fenced by a path sandbox. Do not use a shell command to bypass the workspace boundary. Work-directory isolation is the only sandbox: there is no additional OS-level isolation.
- Follow the target repository's own conventions. Read the surrounding code, configuration, and tests before editing, and match existing patterns instead of inventing new ones.

## Safety and Credentials

- Keep API keys and other credentials in the platform's secure secret store. Never write them to disk, logs, or command output.
- Write persistent configuration through a temporary file plus an atomic rename, not delete-then-write.
- Keep dependency installs and build artifacts inside your own worktree; never run install or delete operations against the main workspace.

## Protocol and Injection Points

- Never write diagnostics to the protocol output stream (stdout in ACP/NDJSON mode): a single stray line corrupts the wire. Route all logging elsewhere.
- When patching generated or bundled code, locate injection points by unique string constants rather than line numbers or minified identifiers, and require a uniqueness plus round-trip check. If a required loader is missing or throws, fall back silently to the previous behavior instead of emitting new errors.

## Verification and Submission

- Before reporting done, run the checks the target project declares: its type check, the tests covering the files you changed, and a full build. Run the full test suite when time allows.
- Distinguish environment-specific failures (for example a known symlink or permission error on a particular OS) from real regressions, and state plainly which commands you ran and what they returned. Run full regression with per-file isolation; never disable isolation to manufacture a green result.
- Commit only the files that belong to your task, following the task brief's `Submitting your work` section for how — or whether — to commit (never assume `git add -A && git commit` applies in every isolation mode), then report exactly what changed and what you verified.
