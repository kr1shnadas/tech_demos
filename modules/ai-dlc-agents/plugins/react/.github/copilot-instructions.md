<!--
SPDX-License-Identifier: Apache-2.0
Copyright 2026 Krishna Das
See NOTICE at the repository root.
-->

# Dev lifecycle

Stack: react. Profile: startup. Workflow: react-ui.

The coding tool is the model. This kit does not call a model API.

- inception (analyst, approval gate): requirements-to-stories. Writes: docs.
- construction (builder, approval gate): component-model, generate-react-view, generate-react-tests. Writes: src, test.
- operations (reviewer, no gate): review-diff. Writes: docs.

Phase state is `.dlc/state.json`. The audit log is `.dlc/audit.jsonl`.


The Copilot CLI and the cloud agent run `.github/hooks/dlc.json` before a tool call. That hook can deny the call. Copilot chat in an editor may not run this hook. There the same rules are instructions, not a block.
