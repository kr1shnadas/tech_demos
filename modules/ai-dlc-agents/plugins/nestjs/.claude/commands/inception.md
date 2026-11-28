---
name: inception
description: Run the inception phase and stop at its gate
---

<!--
SPDX-License-Identifier: Apache-2.0
Copyright 2026 Krishna Das
See NOTICE at the repository root.
-->

# inception

Run these roles in order. The guard allows writes only for the active role.
1. analyst: requirements-to-stories. Writes: docs. Then run `pnpm dlc handoff --agent architect --actor <name>`.
2. architect: architecture-design, api-contract. Writes: docs/architecture, docs/adr.
Read `.dlc/state.json`. The active phase must be inception.
When every role is done, stop. Ask a person to run `pnpm dlc approve --phase inception --actor <name>`.
Do not start the next phase in this turn.
This phase has an approval gate.


This command is for claude.
