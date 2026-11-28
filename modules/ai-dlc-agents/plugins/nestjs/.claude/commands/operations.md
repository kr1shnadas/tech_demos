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

Run these roles in order. The guard allows writes only for the active role.
1. security-reviewer: threat-model, security-review. Writes: docs/security. Then run `pnpm dlc handoff --agent reviewer --actor <name>`.
2. reviewer: review-diff. Writes: docs. Then run `pnpm dlc handoff --agent docs-writer --actor <name>`.
3. docs-writer: generate-readme, changelog. Writes: docs, README.md, CHANGELOG.md.
Read `.dlc/state.json`. The active phase must be operations.
When every role is done, stop. Ask a person to run `pnpm dlc approve --phase operations --actor <name>`.
Do not start the next phase in this turn.
This phase has no gate of its own, but earlier gates still apply.


This command is for claude.
