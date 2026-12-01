## Responsibility
Pure L2 semantic merge layer. Builds prompt, parses/validates model JSON, and converts suggestions to CurationAction.
## Coupled files
Import outline references json-extract and memory-curate helpers; no file I/O, clock, or VSCode dependency.
## Contract
Exports merge types, MAX_MERGE_FACTS, buildMergePrompt, parseMergeResponse, suggestionsToActions, chunkFacts.
## Invariants
Keep/absorb must be verbatim facts. absorb is non-empty, unique, excludes keep. merged differs from keep. Failures go to rejected.