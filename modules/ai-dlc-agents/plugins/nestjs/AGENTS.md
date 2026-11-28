<!--
SPDX-License-Identifier: Apache-2.0
Copyright 2026 Krishna Das
See NOTICE at the repository root.
-->

# Dev lifecycle

Stack: nestjs. Profile: startup. Workflow: nestjs-crud.

The coding tool is the model. This kit does not call a model API.

- inception (analyst, approval gate): requirements-to-stories. Writes: docs.
- construction (builder, approval gate): domain-model, generate-nest-module, generate-tests. Writes: src, test.
- operations (reviewer, no gate): review-diff. Writes: docs.

Phase state is `.dlc/state.json`. The audit log is `.dlc/audit.jsonl`.


## What this tool enforces

Codex has no project hook that runs the guard script. The sandbox below limits writes to the workspace and asks before a command leaves that sandbox. It does not know the phase path prefixes, and it does not know whether inception was approved. Those checks are instructions here, plus the `dlc_*` MCP tools when Codex is willing to call them. The script is at `.dlc/engine.mjs` if a future hook needs it.

## Sandbox

Project config is `.codex/config.toml`: `sandbox_mode = "workspace-write"` and `approval_policy = "on-request"`. A copy of the guidance can live in `~/.codex/AGENTS.md`. This install does not write outside the project.
