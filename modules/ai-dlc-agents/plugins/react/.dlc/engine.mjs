/**
 * SPDX-License-Identifier: Apache-2.0
 * Copyright 2026 Krishna Das
 *
 * See NOTICE at the repository root.
 *
 * Shared guard. Each coding tool's hook runs this file with `node`.
 * It blocks risky shell commands, blocks writes outside the active phase,
 * refuses a later phase until the previous gated phase is approved,
 * and appends every call to an audit log.
 */

import { appendFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { createHash } from "node:crypto";
import path from "node:path";
import { fileURLToPath } from "node:url";

const phaseOrder = ["inception", "construction", "operations"];

const risky = [
  /\brm\s+-[^\n]*\brf\b/,
  /\brm\s+(-[^\s]*\s+)?(\/|~)(\s|$)/,
  /\bsudo\b/,
  /\bmkfs(\.\w+)?\b/,
  /\bdd\s+[^\n]*\bif=/,
  /\b(shutdown|reboot|poweroff)\b/,
  /\bchmod\s+(-[^\s]+\s+)*777\b/,
  /\bgit\s+push\b[^\n]*--force\b/,
  /\bgit\s+reset\s+--hard\b/,
  /\b(curl|wget)\b[^\n]*\|\s*(sh|bash)\b/,
  /:\(\)\s*\{/,
];

export function sha256(value) {
  const text = typeof value === "string" ? value : JSON.stringify(value);
  return createHash("sha256").update(text).digest("hex");
}

export function findRoot(start = process.cwd()) {
  let dir = path.resolve(start);
  while (true) {
    if (existsSync(path.join(dir, ".dlc", "policy.json"))) return dir;
    const parent = path.dirname(dir);
    if (parent === dir) return path.resolve(start);
    dir = parent;
  }
}

export function policyPath(root) {
  return path.join(root, ".dlc", "policy.json");
}

export function statePath(root) {
  return path.join(root, ".dlc", "state.json");
}

export function auditPath(root) {
  return path.join(root, ".dlc", "audit.jsonl");
}

export function readPolicy(root) {
  return JSON.parse(readFileSync(policyPath(root), "utf8"));
}

export function readState(root) {
  return JSON.parse(readFileSync(statePath(root), "utf8"));
}

export function writeState(root, state) {
  mkdirSync(path.dirname(statePath(root)), { recursive: true });
  writeFileSync(statePath(root), `${JSON.stringify(state, null, 2)}\n`, "utf8");
}

export function initialState(policy) {
  return {
    activePhase: policy.phases[0]?.name ?? "inception",
    approved: [],
    profile: policy.profile,
    workflow: policy.workflow,
  };
}

export function approvePhase(root, phase, actor) {
  const policy = readPolicy(root);
  const state = readState(root);
  const known = policy.phases.some((item) => item.name === phase);
  if (!known) throw new Error(`phase ${phase} is not in this workflow.`);
  const index = phaseOrder.indexOf(phase);
  if (state.activePhase !== phase) {
    throw new Error(`the active phase is ${state.activePhase}, not ${phase}.`);
  }
  for (const earlier of phaseOrder.slice(0, index)) {
    const spec = policy.phases.find((item) => item.name === earlier);
    if (spec?.approvalGate && !state.approved.includes(earlier)) {
      throw new Error(`${phase} stays closed until ${earlier} is approved.`);
    }
  }
  if (!state.approved.includes(phase)) state.approved.push(phase);
  const next = phaseOrder[index + 1];
  state.activePhase = next && policy.phases.some((item) => item.name === next) ? next : phase;
  writeState(root, state);
  appendAudit(root, {
    actor,
    action: "phase.approved",
    phase,
    decision: "allow",
    reason: `approved ${phase}`,
    inputHash: sha256({ phase, actor }),
    outputHash: sha256(state),
  });
  return state;
}

export function appendAudit(root, entry) {
  const file = auditPath(root);
  mkdirSync(path.dirname(file), { recursive: true });
  const previous = existsSync(file) ? readFileSync(file, "utf8") : "";
  const seq = previous.split("\n").filter(Boolean).length + 1;
  const line = JSON.stringify({ seq, at: new Date().toISOString(), ...entry });
  appendFileSync(file, `${line}\n`, "utf8");
  return { seq, line };
}

export function normalize(payload, tool) {
  const body = payload && typeof payload === "object" ? payload : {};
  const toolName = String(body.tool_name ?? body.toolName ?? body.tool ?? "");
  const input = objectInput(body.tool_input ?? body.toolInput ?? body.toolArgs ?? body.arguments ?? {});
  const command = stringField(body.command) || stringField(input.command);
  const filePath =
    stringField(input.file_path) ||
    stringField(input.filePath) ||
    stringField(input.path) ||
    stringField(input.target_file) ||
    stringField(input.notebook_path);
  const kind = classify(toolName, command, filePath, tool);
  return { tool: toolName || kind, kind, command, filePath, raw: body };
}

export function decide(event, policy, state) {
  if (event.kind === "shell" && event.command && isRiskyCommand(event.command)) {
    return { allow: false, reason: "blocked a risky shell command." };
  }
  if (event.kind !== "write") return { allow: true, reason: "allowed." };
  const phase = policy.phases.find((item) => item.name === state.activePhase) ?? policy.phases[0];
  if (!phase) return { allow: false, reason: "no active phase is configured." };
  const closed = closedReason(policy, state, phase);
  if (closed) return { allow: false, reason: closed };
  if (!pathAllowed(event.filePath, phase.allowedPaths)) {
    return {
      allow: false,
      reason: `${event.filePath || "that path"} is outside the ${phase.name} paths (${phase.allowedPaths.join(", ")}).`,
    };
  }
  return { allow: true, reason: "allowed." };
}

export function isRiskyCommand(command) {
  return risky.some((pattern) => pattern.test(command));
}

export function pathAllowed(filePath, allowed) {
  if (!filePath) return false;
  const normalized = filePath.replaceAll("\\", "/");
  if (normalized.startsWith("/") || normalized.startsWith("../") || normalized === ".." || normalized.includes("/../")) {
    return false;
  }
  const prefix = normalized.split("/")[0];
  return Boolean(prefix && allowed.includes(prefix));
}

export function formatResponse(tool, decision) {
  if (tool === "cursor") {
    return {
      exitCode: 0,
      body: JSON.stringify({
        permission: decision.allow ? "allow" : "deny",
        user_message: decision.reason,
        agent_message: decision.reason,
      }),
    };
  }
  if (tool === "copilot") {
    if (decision.allow) return { exitCode: 0, body: "" };
    return {
      exitCode: 0,
      body: JSON.stringify({
        permissionDecision: "deny",
        permissionDecisionReason: decision.reason,
      }),
    };
  }
  if (decision.allow) return { exitCode: 0, body: "" };
  return {
    exitCode: 0,
    body: JSON.stringify({
      hookSpecificOutput: {
        hookEventName: "PreToolUse",
        permissionDecision: "deny",
        permissionDecisionReason: decision.reason,
      },
    }),
  };
}

export function evaluate(raw, tool, root) {
  const policy = readPolicy(root);
  const state = readState(root);
  const event = normalize(raw, tool);
  const decision = decide(event, policy, state);
  appendAudit(root, {
    actor: "hook",
    action: decision.allow ? "tool.allow" : "tool.deny",
    phase: state.activePhase,
    tool: event.tool,
    decision: decision.allow ? "allow" : "deny",
    reason: decision.reason,
    inputHash: sha256(event.command || event.filePath || event.tool),
    outputHash: sha256(decision),
  });
  return { event, decision, response: formatResponse(tool, decision) };
}

function closedReason(policy, state, phase) {
  const index = phaseOrder.indexOf(phase.name);
  for (const earlier of phaseOrder.slice(0, index)) {
    const spec = policy.phases.find((item) => item.name === earlier);
    if (spec?.approvalGate && !state.approved.includes(earlier)) {
      return `${phase.name} is closed until ${earlier} is approved.`;
    }
  }
  return "";
}

function classify(toolName, command, filePath, hintedTool) {
  const name = toolName.toLowerCase();
  if (command && !filePath) return "shell";
  if (["bash", "shell", "execute", "powershell"].includes(name)) return "shell";
  if (["read", "grep", "glob", "view", "search"].includes(name)) return "read";
  if (filePath && ["write", "edit", "notebookedit", "delete", "multiedit"].includes(name)) return "write";
  if (filePath && hintedTool) return "write";
  if (filePath) return "write";
  return "other";
}

function objectInput(value) {
  if (typeof value === "string") {
    try {
      const parsed = JSON.parse(value);
      return parsed && typeof parsed === "object" ? parsed : {};
    } catch {
      return {};
    }
  }
  return value && typeof value === "object" ? value : {};
}

function stringField(value) {
  return typeof value === "string" && value.trim() ? value.trim() : "";
}

function readStdin() {
  return new Promise((resolve) => {
    let data = "";
    process.stdin.setEncoding("utf8");
    process.stdin.on("data", (chunk) => {
      data += chunk;
    });
    process.stdin.on("end", () => resolve(data));
  });
}

async function main() {
  const toolFlag = process.argv.indexOf("--tool");
  const tool = toolFlag >= 0 ? process.argv[toolFlag + 1] : "claude";
  const rootFlag = process.argv.indexOf("--root");
  const root = rootFlag >= 0 ? path.resolve(process.argv[rootFlag + 1]) : findRoot();
  const text = await readStdin();
  let payload = {};
  if (text.trim()) payload = JSON.parse(text);
  const result = evaluate(payload, tool || "claude", root);
  if (result.response.body) process.stdout.write(result.response.body);
  process.exitCode = result.response.exitCode;
}

const invoked = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (invoked) {
  main().catch((error) => {
    process.stderr.write(`${error instanceof Error ? error.message : "guard failed."}\n`);
    process.exitCode = 1;
  });
}
