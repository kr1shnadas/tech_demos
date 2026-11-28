/**
 * SPDX-License-Identifier: Apache-2.0
 * Copyright 2026 Krishna Das
 *
 * See NOTICE at the repository root.
 */

import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import type { AgentSpec, KitConfig, SkillSpec } from "../config/kit-config.js";
import type { Policy } from "../guard/engine.mjs";
import { freshState, policyFromConfig } from "../guard/policy.js";

export const toolNames = ["claude", "cursor", "copilot", "codex"] as const;
export type ToolName = (typeof toolNames)[number];

const notice = `<!--
SPDX-License-Identifier: Apache-2.0
Copyright 2026 Krishna Das
See NOTICE at the repository root.
-->`;

const scriptNotice = `/**
 * SPDX-License-Identifier: Apache-2.0
 * Copyright 2026 Krishna Das
 *
 * See NOTICE at the repository root.
 */`;

export function renderInstall(config: KitConfig, tools: readonly ToolName[]): Record<string, string> {
  const policy = policyFromConfig(config);
  const state = freshState(policy);
  const files: Record<string, string> = {
    ".dlc/policy.json": `${JSON.stringify(policy, null, 2)}\n`,
    ".dlc/state.json": `${JSON.stringify(state, null, 2)}\n`,
    ...scriptFiles(),
  };
  const selected = new Set(tools);
  if (selected.has("claude")) Object.assign(files, renderClaude(config, policy));
  if (selected.has("cursor")) Object.assign(files, renderCursor(config, policy));
  if (selected.has("copilot")) Object.assign(files, renderCopilot(config, policy));
  if (selected.has("codex")) Object.assign(files, renderCodex(config, policy));
  return files;
}

function renderClaude(config: KitConfig, policy: Policy): Record<string, string> {
  const files: Record<string, string> = {};
  const agents = config.agents.map((agent) => `./.claude/agents/${agent.name}.md`);
  files[".claude-plugin/plugin.json"] = `${JSON.stringify(
    {
      name: "ai-dlc",
      version: "0.1.0",
      description: "AI-DLC skills, subagents, phase commands, and a guard hook.",
      author: { name: "Krishna Das" },
      skills: ["./.claude/skills"],
      commands: "./.claude/commands",
      agents,
      hooks: "./.claude/hooks/hooks.json",
    },
    null,
    2,
  )}\n`;
  for (const skill of config.skills) {
    files[`.claude/skills/${skill.name}/SKILL.md`] = skillPage(skill);
  }
  for (const agent of config.agents) {
    files[`.claude/agents/${agent.name}.md`] = claudeAgent(agent, policy);
  }
  for (const phase of policy.phases) {
    files[`.claude/commands/${phase.name}.md`] = commandPage(phase.name, policy, "claude");
  }
  const hook = {
    matcher: "Write|Edit|NotebookEdit|Bash",
    hooks: [
      {
        type: "command",
        command: 'node "${CLAUDE_PROJECT_DIR}/.dlc/engine.mjs" --tool claude',
      },
    ],
  };
  files[".claude/settings.json"] = `${JSON.stringify({ hooks: { PreToolUse: [hook] } }, null, 2)}\n`;
  files[".claude/hooks/hooks.json"] = `${JSON.stringify(
    {
      hooks: {
        PreToolUse: [
          {
            matcher: "Write|Edit|NotebookEdit|Bash",
            hooks: [
              {
                type: "command",
                command: 'node "${CLAUDE_PLUGIN_ROOT}/.dlc/engine.mjs" --tool claude',
              },
            ],
          },
        ],
      },
    },
    null,
    2,
  )}\n`;
  files[".mcp.json"] = mcpConfig([".dlc/mcp.mjs"]);
  return files;
}

function renderCursor(config: KitConfig, policy: Policy): Record<string, string> {
  const files: Record<string, string> = {};
  files[".cursor/rules/lifecycle.mdc"] = cursorRule(config, policy);
  for (const skill of config.skills) {
    files[`.cursor/rules/${skill.name}.mdc`] = `---
description: ${yamlQuote(skill.description)}
alwaysApply: false
---

${notice}

# ${skill.name}

${skill.whenToUse}

${skill.promptTemplate.trim()}
`;
  }
  for (const phase of policy.phases) {
    files[`.cursor/commands/${phase.name}.md`] = commandPage(phase.name, policy, "cursor");
  }
  files[".cursor/hooks.json"] = `${JSON.stringify(
    {
      version: 1,
      hooks: {
        preToolUse: [{ command: "node .dlc/engine.mjs --tool cursor", failClosed: true }],
        beforeShellExecution: [{ command: "node .dlc/engine.mjs --tool cursor", failClosed: true }],
      },
    },
    null,
    2,
  )}\n`;
  files[".cursor/mcp.json"] = `${JSON.stringify(
    {
      mcpServers: {
        dlc: {
          command: "node",
          args: ["${workspaceFolder}/.dlc/mcp.mjs"],
        },
      },
    },
    null,
    2,
  )}\n`;
  return files;
}

function renderCopilot(config: KitConfig, policy: Policy): Record<string, string> {
  const files: Record<string, string> = {};
  files[".github/copilot-instructions.md"] = `${notice}

# Dev lifecycle

${overview(config, policy)}

The Copilot CLI and the cloud agent run \`.github/hooks/dlc.json\` before a tool call. That hook can deny the call. Copilot chat in an editor may not run this hook. There the same rules are instructions, not a block.
`;
  for (const skill of config.skills) {
    const apply = skill.allowedTools.includes("write_file") ? '"**/*.{ts,tsx,js,jsx,md}"' : '"docs/**"';
    files[`.github/instructions/${skill.name}.instructions.md`] = `---
applyTo: ${apply}
---

${notice}

# ${skill.name}

${skill.description}

${skill.whenToUse}

${skill.promptTemplate.trim()}
`;
  }
  for (const phase of policy.phases) {
    files[`.github/prompts/${phase.name}.prompt.md`] = `---
name: ${phase.name}
description: Run the ${phase.name} phase
---

${notice}

${commandBody(phase.name, policy)}
`;
  }
  for (const agent of config.agents) {
    const shell = agent.guardrails.allowedPaths.some(
      (entry) => entry === "src" || entry === "test" || entry === "e2e" || entry.startsWith("src/"),
    );
    const tools = shell ? ["read", "search", "edit", "execute"] : ["read", "search", "edit"];
    files[`.github/agents/${agent.name}.md`] = `---
name: ${agent.name}
description: ${yamlQuote(agent.role)}. ${yamlQuote(agent.systemPrompt)}
tools: ${JSON.stringify(tools)}
---

${notice}

${agentBody(agent, policy)}
`;
  }
  files[".github/hooks/dlc.json"] = `${JSON.stringify(
    {
      version: 1,
      hooks: {
        preToolUse: [
          {
            type: "command",
            bash: "node .dlc/engine.mjs --tool copilot",
            command: "node .dlc/engine.mjs --tool copilot",
            timeoutSec: 15,
          },
        ],
      },
    },
    null,
    2,
  )}\n`;
  return files;
}

function renderCodex(config: KitConfig, policy: Policy): Record<string, string> {
  return {
    "AGENTS.md": `${notice}

# Dev lifecycle

${overview(config, policy)}

## What this tool enforces

Codex has no project hook that runs the guard script. The sandbox below limits writes to the workspace and asks before a command leaves that sandbox. It does not know the phase path prefixes, and it does not know whether inception was approved. Those checks are instructions here, plus the \`dlc_*\` MCP tools when Codex is willing to call them. The script is at \`.dlc/engine.mjs\` if a future hook needs it.

## Sandbox

Project config is \`.codex/config.toml\`: \`sandbox_mode = "workspace-write"\` and \`approval_policy = "on-request"\`. A copy of the guidance can live in \`~/.codex/AGENTS.md\`. This install does not write outside the project.
`,
    ".codex/config.toml": `# SPDX-License-Identifier: Apache-2.0
# Copyright 2026 Krishna Das
# See NOTICE at the repository root.

sandbox_mode = "workspace-write"
approval_policy = "on-request"

[mcp_servers.dlc]
command = "node"
args = [".dlc/mcp.mjs"]
`,
  };
}

function scriptFiles(): Record<string, string> {
  const here = path.dirname(fileURLToPath(import.meta.url));
  const engine = readFileSync(path.resolve(here, "../guard/engine.mjs"), "utf8");
  const mcp = readFileSync(path.resolve(here, "../guard/mcp.mjs"), "utf8");
  return {
    ".dlc/engine.mjs": engine.startsWith("/**") ? engine : `${scriptNotice}\n${engine}`,
    ".dlc/mcp.mjs": mcp,
  };
}

function skillPage(skill: SkillSpec): string {
  return `---
name: ${skill.name}
description: ${yamlQuote(skill.description)} ${yamlQuote(skill.whenToUse)}
---

${notice}

# ${skill.name}

${skill.promptTemplate.trim()}

Allowed tools: ${skill.allowedTools.length ? skill.allowedTools.join(", ") : "none"}.
`;
}

function claudeAgent(agent: AgentSpec, policy: Policy): string {
  const shell = agent.guardrails.allowedPaths.some(
    (entry) => entry === "src" || entry === "test" || entry === "e2e" || entry.startsWith("src/"),
  );
  const tools = shell
    ? ["Read", "Grep", "Glob", "Write", "Edit", "Bash"]
    : ["Read", "Grep", "Glob", "Write", "Edit"];
  return `---
name: ${agent.name}
description: ${yamlQuote(agent.role)}. ${yamlQuote(agent.systemPrompt)}
tools: ${tools.join(", ")}
---

${notice}

${agentBody(agent, policy)}
`;
}

function agentBody(agent: AgentSpec, policy: Policy): string {
  const phases = policy.phases.filter((phase) => phase.agents.some((item) => item.name === agent.name));
  return `# ${agent.role}

${agent.systemPrompt}

Skills: ${agent.skills.join(", ")}.
You may write only under: ${agent.guardrails.allowedPaths.join(", ")}.
Phases: ${phases.map((phase) => phase.name).join(", ") || "none"}.
A hook blocks writes outside the active phase and blocks a later phase until the previous gated phase is approved.
`;
}

function commandPage(phase: string, policy: Policy, tool: string): string {
  return `---
name: ${phase}
description: Run the ${phase} phase and stop at its gate
---

${notice}

${commandBody(phase, policy)}

This command is for ${tool}.
`;
}

function commandBody(phase: string, policy: Policy): string {
  const spec = policy.phases.find((item) => item.name === phase);
  if (!spec) return `Phase ${phase} is not in this workflow.`;
  const roles = spec.agents
    .map((item, index) => {
      const handoff = spec.agents[index + 1]
        ? ` Then run \`pnpm dlc handoff --agent ${spec.agents[index + 1]?.name} --actor <name>\`.`
        : "";
      return `${index + 1}. ${item.name}: ${item.skills.join(", ")}. Writes: ${item.allowedPaths.join(", ")}.${handoff}`;
    })
    .join("\n");
  return `# ${phase}

Run these roles in order. The guard allows writes only for the active role.
${roles}
Read \`.dlc/state.json\`. The active phase must be ${phase}.
When every role is done, stop. Ask a person to run \`pnpm dlc approve --phase ${phase} --actor <name>\`.
Do not start the next phase in this turn.
${spec.approvalGate ? "This phase has an approval gate." : "This phase has no gate of its own, but earlier gates still apply."}
`;
}

function cursorRule(config: KitConfig, policy: Policy): string {
  return `---
description: AI-DLC phases, path guardrails, and approval gates
alwaysApply: true
---

${notice}

${overview(config, policy)}

Hooks in \`.cursor/hooks.json\` deny a write outside the active phase, a risky shell command, and construction before inception is approved. \`failClosed\` is set, so a broken hook blocks the action instead of allowing it.
`;
}

function overview(config: KitConfig, policy: Policy): string {
  const lines = policy.phases.map((phase) => {
    const gate = phase.approvalGate ? "approval gate" : "no gate";
    const roles = phase.agents
      .map((item) => `${item.name} (${item.skills.join(", ")} writes ${item.allowedPaths.join(", ")})`)
      .join("; ");
    return `- ${phase.name} (${gate}): ${roles}.`;
  });
  return `Stack: ${policy.stack}. Profile: ${config.profile}. Workflow: ${policy.workflow}.

The coding tool is the model. This kit does not call a model API.

${lines.join("\n")}

Phase state is \`.dlc/state.json\`. The audit log is \`.dlc/audit.jsonl\`.
`;
}

function mcpConfig(args: string[]): string {
  return `${JSON.stringify({ mcpServers: { dlc: { command: "node", args } } }, null, 2)}\n`;
}

function yamlQuote(value: string): string {
  return value.replaceAll("\n", " ").replaceAll(":", " -");
}

export const authorCredit = {
  name: "Krishna Das",
  email: "7599778+kr1shnadas@users.noreply.github.com",
  copyright: "Copyright 2026 Krishna Das",
  license: "Apache-2.0" as const,
  notice: "See NOTICE at the repository root.",
  profile: "https://github.com/kr1shnadas",
};

export const buildFingerprint = "ai-dlc-agents@0.1.0#src/adapters/render.ts";
