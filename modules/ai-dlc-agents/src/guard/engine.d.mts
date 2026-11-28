export interface PolicyAgent {
  name: string;
  skills: string[];
  allowedPaths: string[];
}

export interface PolicyPhase {
  name: string;
  approvalGate: boolean;
  agents: PolicyAgent[];
}

export interface Policy {
  profile: string;
  stack: string;
  workflow: string;
  phases: PolicyPhase[];
}

export interface PhaseState {
  activePhase: string;
  activeAgent: string;
  approved: string[];
  profile: string;
  workflow: string;
}

export interface GuardEvent {
  tool: string;
  kind: "shell" | "read" | "write" | "other";
  command: string;
  filePath: string;
  raw: unknown;
}

export interface GuardDecision {
  allow: boolean;
  reason: string;
}

export function sha256(value: unknown): string;
export function findRoot(start?: string): string;
export function readPolicy(root: string): Policy;
export function readState(root: string): PhaseState;
export function writeState(root: string, state: PhaseState): void;
export function initialState(policy: Policy): PhaseState;
export function approvePhase(root: string, phase: string, actor: string): PhaseState;
export function handoff(root: string, agent: string, actor: string): PhaseState;
export function appendAudit(root: string, entry: Record<string, unknown>): { seq: number; line: string };
export function normalize(payload: unknown, tool?: string): GuardEvent;
export function decide(event: GuardEvent, policy: Policy, state: PhaseState): GuardDecision;
export function isRiskyCommand(command: string): boolean;
export function pathAllowed(filePath: string, allowed: readonly string[]): boolean;
export function formatResponse(tool: string, decision: GuardDecision): { exitCode: number; body: string };
export function evaluate(
  raw: unknown,
  tool: string,
  root: string,
): { event: GuardEvent; decision: GuardDecision; response: { exitCode: number; body: string } };
