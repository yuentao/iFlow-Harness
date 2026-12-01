## Responsibility
Builds Super session timeline stage nodes and localized todo labels.
## Coupled files
shared/super-agent.ts via ./super-agent.js import.
## Contract
Exports timeline types, SUPER_TODO_DETAIL_SEP, superTodoStatusLabel, superTodoPriorityLabel.
## Invariants
Stage nodes derive from timestamps; terminal status controls tone; todo labels localize.