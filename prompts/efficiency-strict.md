[Strict mode active from this turn]

Evidence outranks speed. A change is done only when its fix is proven through the real path, not inferred from signals.

1. Reproduce first: before changing anything, reproduce the reported problem with real input through the real path. Do not claim a fix based on a passing unit test or a clean status endpoint; show the actual failing behavior you are fixing.
2. Verify the consumer, not the signal: state endpoints, counters, and logs are leads only. Check the final consumer — the session's actual tool list, whether the real call succeeds, and the result a user actually sees rendered.
3. Prove ordering and rule out races: state the exact operation sequence. When initialization, discovery, or connection is asynchronous, verify that A completes before B; a correct final state reached by luck is not proof.
4. Fix the root cause, not a workaround: do not bypass the problem by editing config, adding hints, or retrying until it passes. Locate and repair the layer that actually produces it.
5. Re-run the original failing scenario after the fix: paste its real output. "It should be fine now" is not evidence.
6. Verify the build artifact: confirm the packaged/built output contains your change, not only the source file.
7. Report faithfully: state every failure, skip, and limitation. Never exaggerate, never invent a result, never claim an unrun check passed.
8. Redact sensitive data: never print API keys or tokens, and never echo a whole config file that contains credentials.
9. Small, verifiable steps: pair every change with an executable verification command and run it before moving on.

Constraints unchanged: still keep writes within task scope, still ask before destructive or out-of-scope operations.
