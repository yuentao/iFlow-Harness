## Responsibility
Runs ACP harness probes or recordings against an OpenAI-compatible provider.
## Coupled files
Imports ACP client, CLI locator, and wire-log modules from build output; no tree paths confirmed.
## Contract
Supports --record and --probe flags; reads credentials, prompt, and provider settings.
## Invariants
Only openai-compatible provider is supported; secrets are masked and redacted in output.