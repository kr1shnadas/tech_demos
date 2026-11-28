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

Use the builder role and these skills: component-model, generate-react-view, generate-react-tests.
Write only under: src, test.
Read `.dlc/state.json`. The active phase must be construction.
When the work is ready, stop. Ask a person to run `pnpm dlc approve --phase construction --actor <name>`.
Do not start the next phase in this turn.
This phase has an approval gate.


This command is for cursor.
