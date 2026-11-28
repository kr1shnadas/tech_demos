<!--
SPDX-License-Identifier: Apache-2.0
Copyright 2026 Krishna Das
See NOTICE at the repository root.
-->

# Dev lifecycle

Stack: react. Profile: startup. Workflow: react-ui.

The coding tool is the model. This kit does not call a model API.

- inception (approval gate): analyst (requirements-to-stories writes docs); architect (architecture-design, api-contract writes docs/architecture, docs/adr).
- construction (approval gate): builder (component-model, generate-react-view, generate-react-tests writes src, test); tester (test-plan, generate-e2e-tests writes src/__tests__, e2e).
- operations (no gate): security-reviewer (threat-model, security-review writes docs/security); reviewer (review-diff writes docs); docs-writer (generate-readme, changelog writes docs, README.md, CHANGELOG.md).

Phase state is `.dlc/state.json`. The audit log is `.dlc/audit.jsonl`.


The Copilot CLI and the cloud agent run `.github/hooks/dlc.json` before a tool call. That hook can deny the call. Copilot chat in an editor may not run this hook. There the same rules are instructions, not a block.
