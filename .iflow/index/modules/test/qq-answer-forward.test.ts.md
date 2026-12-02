## Responsibility
Tests QqService forwarding and formatting for remote task question and answer flows.

## Coupled files
Uses QqService, createQqServiceHost, QqTaskStore, and shared QQ task helpers.

## Contract
Exercises answer ports, question timeouts, notice formatting, and task routing.

## Invariants
Missing or throwing answer ports are handled; task records persist in the in-memory store.