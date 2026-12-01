## Responsibility
Configures streamed tool-call JSON repair behavior.
## Coupled files
scripts/vendor-cli.mjs
## Contract
JSON config with enabled, modelPatterns, onParseError, repairTruncatedJson, dropEmptyArgs, logDropped.
## Invariants
enabled true; onParseError drop; repairTruncatedJson true; dropEmptyArgs false; logDropped true.