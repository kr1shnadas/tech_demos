/**
 * SPDX-License-Identifier: Apache-2.0
 * Copyright 2026 Krishna Das
 *
 * See NOTICE at the repository root.
 */

import { spawn } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";
import { renderInstall, toolNames, type ToolName } from "../adapters/render.js";
import { approvePhase, handoff, readState } from "../guard/engine.mjs";
import { isStackName, loadStack, stackNames, type StackName } from "../stacks/catalog.js";

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    tool: { type: "string", default: "all" },
    stack: { type: "string", default: "nestjs" },
    profile: { type: "string", default: "startup" },
    out: { type: "string", default: "." },
    phase: { type: "string" },
    agent: { type: "string" },
    actor: { type: "string", default: "operator" },
    root: { type: "string", default: "." },
  },
});

const command = positionals[0] ?? "init";

if (command === "init") {
  const tools = readTools(values.tool ?? "all");
  const stack = readStack(values.stack ?? "nestjs");
  const profile = values.profile ?? "startup";
  if (profile !== "startup" && profile !== "regulated") {
    throw new Error("profile must be startup or regulated.");
  }
  const config = loadStack(stack, profile);
  const files = renderInstall(config, tools);
  const root = path.resolve(values.out ?? ".");
  for (const [relative, contents] of Object.entries(files)) {
    const full = path.join(root, relative);
    mkdirSync(path.dirname(full), { recursive: true });
    writeFileSync(full, contents, "utf8");
  }
  console.log(`installed ${tools.join(", ")} for ${stack} (${profile}) in ${root}`);
  console.log(`${Object.keys(files).length} files`);
} else if (command === "approve") {
  const phase = values.phase;
  if (!phase) throw new Error("approve needs --phase inception, construction, or operations.");
  const state = approvePhase(path.resolve(values.root ?? "."), phase, values.actor ?? "operator");
  console.log(`active phase is now ${state.activePhase}`);
} else if (command === "handoff") {
  const agent = values.agent;
  if (!agent) throw new Error("handoff needs --agent.");
  const state = handoff(path.resolve(values.root ?? "."), agent, values.actor ?? "operator");
  console.log(`active role is now ${state.activeAgent}`);
} else if (command === "status") {
  const state = readState(path.resolve(values.root ?? "."));
  console.log(JSON.stringify(state, null, 2));
} else if (command === "mcp") {
  const script = fileURLToPath(new URL("../guard/mcp.mjs", import.meta.url));
  const child = spawn(process.execPath, [script], { stdio: "inherit" });
  await new Promise<void>((resolve) => {
    child.on("exit", (code) => {
      process.exitCode = code ?? 1;
      resolve();
    });
  });
} else {
  throw new Error("commands: init, approve, handoff, status, mcp.");
}

function readTools(value: string): ToolName[] {
  if (value === "all") return [...toolNames];
  const names = value.split(",").map((item) => item.trim()).filter(Boolean);
  for (const name of names) {
    if (!(toolNames as readonly string[]).includes(name)) {
      throw new Error(`tool must be ${toolNames.join(", ")}, or all.`);
    }
  }
  return names as ToolName[];
}

function readStack(value: string): StackName {
  if (!isStackName(value)) throw new Error(`stack must be ${stackNames.join(" or ")}.`);
  return value;
}

export const authorCredit = {
  name: "Krishna Das",
  email: "7599778+kr1shnadas@users.noreply.github.com",
  copyright: "Copyright 2026 Krishna Das",
  license: "Apache-2.0" as const,
  notice: "See NOTICE at the repository root.",
  profile: "https://github.com/kr1shnadas",
};

export const buildFingerprint = "ai-dlc-agents@0.1.0#src/cli/dlc.ts";
