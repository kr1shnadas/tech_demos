/**
 * SPDX-License-Identifier: Apache-2.0
 * Copyright 2026 Krishna Das
 *
 * See NOTICE at the repository root.
 */

import { readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { renderInstall, toolNames } from "../src/adapters/render.js";
import { loadStack, stackNames } from "../src/stacks/catalog.js";

describe("tool install", () => {
  const nest = loadStack("nestjs", "startup");
  const react = loadStack("react", "startup");

  it("validates both skill packs", () => {
    expect(nest.stack).toBe("nestjs");
    expect(nest.workflows[0]?.name).toBe("nestjs-crud");
    expect(nest.skills).toHaveLength(13);
    expect(nest.agents).toHaveLength(7);
    expect(nest.skills.map((skill) => skill.name)).toContain("generate-nest-module");
    expect(react.stack).toBe("react");
    expect(react.skills).toHaveLength(13);
    expect(react.agents).toHaveLength(7);
    expect(react.agents.map((agent) => agent.name)).toEqual(nest.agents.map((agent) => agent.name));
    expect(react.skills.map((skill) => skill.name)).toContain("generate-react-view");
    expect(react.workflows[0]?.phases[2]?.steps.map((step) => step.agent)).toEqual([
      "security-reviewer",
      "reviewer",
      "docs-writer",
    ]);
    expect(react.workflows[0]?.phases.map((phase) => phase.phase)).toEqual(["inception", "construction", "operations"]);
  });

  it("renders Claude Code, Cursor, Copilot, and Codex from one config", () => {
    const files = renderInstall(nest, toolNames);
    expect(files[".claude-plugin/plugin.json"]).toContain('"name": "ai-dlc"');
    expect(files[".claude/skills/requirements-to-stories/SKILL.md"]).toContain("name: requirements-to-stories");
    expect(files[".claude/agents/builder.md"]).toContain("tools: Read, Grep, Glob, Write, Edit, Bash");
    expect(files[".claude/agents/architect.md"]).toContain("docs/architecture");
    expect(files[".claude/agents/security-reviewer.md"]).not.toContain("Bash");
    expect(files[".claude/commands/inception.md"]).toContain("handoff --agent architect");
    expect(files[".claude/commands/inception.md"]).toContain("pnpm dlc approve --phase inception");
    expect(files[".claude/settings.json"]).toContain("PreToolUse");
    expect(files[".dlc/engine.mjs"]).toContain("blocked a risky shell command");

    expect(files[".cursor/rules/lifecycle.mdc"]).toContain("alwaysApply: true");
    expect(files[".cursor/commands/construction.md"]).toContain("name: construction");
    expect(files[".cursor/hooks.json"]).toContain('"failClosed": true');
    expect(files[".cursor/mcp.json"]).toContain("mcpServers");

    expect(files[".github/copilot-instructions.md"]).toContain("may not run this hook");
    expect(files[".github/instructions/generate-nest-module.instructions.md"]).toContain("applyTo:");
    expect(files[".github/prompts/operations.prompt.md"]).toContain("name: operations");
    expect(files[".github/agents/analyst.md"]).toContain("name: analyst");
    expect(files[".github/hooks/dlc.json"]).toContain("preToolUse");

    expect(files["AGENTS.md"]).toContain("does not know the phase path prefixes");
    expect(files[".codex/config.toml"]).toContain('sandbox_mode = "workspace-write"');
    expect(files[".codex/config.toml"]).toContain('approval_policy = "on-request"');
    expect(files[".dlc/mcp.mjs"]).toContain("dlc_approve");

    const policy = JSON.parse(files[".dlc/policy.json"]) as { phases: { name: string; approvalGate: boolean }[] };
    expect(policy.phases.find((phase) => phase.name === "operations")?.approvalGate).toBe(false);
  });

  it("turns every gate on for the regulated profile", () => {
    const files = renderInstall(loadStack("react", "regulated"), ["cursor"]);
    const policy = JSON.parse(files[".dlc/policy.json"]) as { profile: string; phases: { approvalGate: boolean }[] };
    expect(policy.profile).toBe("regulated");
    expect(policy.phases.every((phase) => phase.approvalGate)).toBe(true);
    expect(files[".cursor/rules/generate-react-view.mdc"]).toContain("generate-react-view");
    expect(files[".claude/settings.json"]).toBeUndefined();
  });

  it("matches the shipped plugin trees", () => {
    for (const stack of stackNames) {
      const files = renderInstall(loadStack(stack, "startup"), toolNames);
      const root = path.resolve(import.meta.dirname, "../plugins", stack);
      const shipped = walk(root);
      expect(shipped.sort()).toEqual(Object.keys(files).sort());
      for (const [relative, contents] of Object.entries(files)) {
        expect(readFileSync(path.join(root, relative), "utf8"), relative).toBe(contents);
      }
    }
  });
});

function walk(dir: string, prefix = ""): string[] {
  const found: string[] = [];
  for (const entry of readdirSync(dir)) {
    const relative = prefix ? `${prefix}/${entry}` : entry;
    const full = path.join(dir, entry);
    if (statSync(full).isDirectory()) found.push(...walk(full, relative));
    else found.push(relative);
  }
  return found;
}

export const authorCredit = {
  name: "Krishna Das",
  email: "7599778+kr1shnadas@users.noreply.github.com",
  copyright: "Copyright 2026 Krishna Das",
  license: "Apache-2.0" as const,
  notice: "See NOTICE at the repository root.",
  profile: "https://github.com/kr1shnadas",
};

export const buildFingerprint = "ai-dlc-agents@0.1.0#test/render.spec.ts";
