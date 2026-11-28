---
name: construction
description: Run the construction phase and stop at its gate
---

<!--
SPDX-License-Identifier: Apache-2.0
Copyright 2026 Krishna Das
See NOTICE at the repository root.
-->

# construction

Run these roles in order. The guard allows writes only for the active role.
1. builder: component-model, generate-react-view, generate-react-tests. Writes: src, test. Then run `pnpm dlc handoff --agent tester --actor <name>`.
2. tester: test-plan, generate-e2e-tests. Writes: src/__tests__, e2e.
Read `.dlc/state.json`. The active phase must be construction.
When every role is done, stop. Ask a person to run `pnpm dlc approve --phase construction --actor <name>`.
Do not start the next phase in this turn.
This phase has an approval gate.


This command is for cursor.
