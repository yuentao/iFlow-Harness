## Responsibility
Curates managed iFlow Added Memories: parses facts, plans drops/merges/archives, applies plans, schedules runs.

## Coupled files
No coupled files confirmed by the provided outline; all behavior is local to this file.

## Contract
Exports ManagedFact, CurationAction, CurationPlan, CurateOptions, ScheduleState and curation functions.

## Invariants
Managed facts live in the iFlow Added Memories section; parsing skips fenced code and keeps line-based records.