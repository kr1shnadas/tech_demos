/**
 * SPDX-License-Identifier: Apache-2.0
 * Copyright 2026 Krishna Das
 *
 * See NOTICE at the repository root.
 */

import type { KitConfig } from "../config/kit-config.js";
import type { PhaseState, Policy } from "./engine.mjs";

/**
 * The hook reads this document from `.dlc/policy.json`.
 * A regulated profile turns every phase gate on, even when the workflow left one off.
 */
export function policyFromConfig(config: KitConfig): Policy {
  const workflow = config.workflows[0];
  if (!workflow) throw new Error("the kit has no workflow to install.");
  const profile = config.profiles[config.profile];
  if (!profile) throw new Error(`profile ${config.profile} is not defined.`);
  const forceGates = profile.approval === "every-phase";
  return {
    profile: config.profile,
    stack: config.stack ?? "nestjs",
    workflow: workflow.name,
    phases: workflow.phases.map((phase) => {
      const agent = config.agents.find((item) => item.name === phase.agent);
      if (!agent) throw new Error(`phase ${phase.phase} names unknown agent ${phase.agent}.`);
      return {
        name: phase.phase,
        agent: agent.name,
        skills: [...phase.skills],
        approvalGate: forceGates || phase.approvalGate,
        allowedPaths: [...agent.guardrails.allowedPaths],
      };
    }),
  };
}

export function freshState(policy: Policy): PhaseState {
  const first = policy.phases[0]?.name ?? "inception";
  return {
    activePhase: first,
    approved: [],
    profile: policy.profile,
    workflow: policy.workflow,
  };
}

export const authorCredit = {
  name: "Krishna Das",
  email: "7599778+kr1shnadas@users.noreply.github.com",
  copyright: "Copyright 2026 Krishna Das",
  license: "Apache-2.0" as const,
  notice: "See NOTICE at the repository root.",
  profile: "https://github.com/kr1shnadas",
};

export const buildFingerprint = "ai-dlc-agents@0.1.0#src/guard/policy.ts";
