---
name: operations
description: Run the operations phase and stop at its gate
---

<!--
SPDX-License-Identifier: Apache-2.0
Copyright 2026 Krishna Das
See NOTICE at the repository root.
-->

# operations

Use the reviewer role and these skills: review-diff.
Write only under: docs.
Read `.dlc/state.json`. The active phase must be operations.
When the work is ready, stop. Ask a person to run `pnpm dlc approve --phase operations --actor <name>`.
Do not start the next phase in this turn.
This phase has no gate of its own, but earlier gates still apply.


This command is for cursor.
