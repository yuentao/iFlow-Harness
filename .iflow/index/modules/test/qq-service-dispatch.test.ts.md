## Responsibility
Tests QQ task creation, idempotency, rate limiting, prompt-length rejection, concurrency queue, remote policy mapping.
## Coupled files
Imports `./qq-service.fixtures.js`, `../src/qq/config.js`, `../src/qq/service.js`.
## Contract
Uses makeService, inbound, waitFor; QqConfig; qqSpawnPolicyFor; rateLimitPerMin, maxConcurrentTasks, remotePolicy.
## Invariants
duplicate msgId creates one task; rate limit rejects without task; overlong prompts rejected; concurrency queues.