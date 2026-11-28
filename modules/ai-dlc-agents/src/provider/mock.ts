/**
 * SPDX-License-Identifier: Apache-2.0
 * Copyright 2026 Krishna Das
 *
 * See NOTICE at the repository root.
 */

import type { ModelProvider, ModelRequest, ModelResponse, SkillInput } from "./types.js";
import { subjectFromIntent } from "./subject.js";
import { buildNestModule, buildServiceTest, domainFromSubject, type DomainModel } from "./nest-files.js";

/**
 * Offline provider. The same skill and the same input always return the same text.
 * It does not open a socket and it does not read an API key. The demo and the tests use it.
 */
export class MockProvider implements ModelProvider {
  readonly kind = "mock" as const;

  async complete(request: ModelRequest): Promise<ModelResponse> {
    const text = render(request);
    const tokensUsed = Math.max(1, Math.ceil(text.length / 4));
    if (tokensUsed > request.maxTokens) {
      return { text: "", tokensUsed, truncated: true };
    }
    return { text, tokensUsed, truncated: false };
  }
}

function render(request: ModelRequest): string {
  const input = request.input;
  switch (request.skill) {
    case "requirements-to-stories":
      return JSON.stringify(stories(input));
    case "domain-model":
      return JSON.stringify(domain(input));
    case "generate-nest-module":
      return JSON.stringify(nestModule(input));
    case "generate-tests":
      return JSON.stringify(tests(input));
    case "review-diff":
      return JSON.stringify(review(input));
    case "architecture-design":
      return JSON.stringify(architecture(input));
    case "api-contract":
      return JSON.stringify(contract(input));
    case "test-plan":
      return JSON.stringify(testPlan(input));
    case "generate-e2e-tests":
      return JSON.stringify(e2e(input));
    case "threat-model":
      return JSON.stringify(threatModel(input));
    case "security-review":
      return JSON.stringify(securityReview(input));
    case "generate-readme":
      return JSON.stringify(readme(input));
    case "changelog":
      return JSON.stringify(changelog(input));
    default:
      return JSON.stringify({
        summary: `Recorded ${request.skill}.`,
        artifact: { skill: request.skill, intent: input.intent },
      });
  }
}

function stories(input: SkillInput): unknown {
  const subject = subjectFromIntent(input.intent);
  const units = [
    {
      id: "U1",
      title: `Create a ${subject.entity}`,
      statement: `A person can create a ${subject.entity}.`,
    },
    {
      id: "U2",
      title: `Read a ${subject.entity}`,
      statement: `A person can list ${subject.plural} and read one of them.`,
    },
    {
      id: "U3",
      title: `Change a ${subject.entity}`,
      statement: `A person can update or delete a ${subject.entity}.`,
    },
  ];
  return {
    summary: `${units.length} units of work for ${subject.entity}.`,
    artifact: { entity: subject.entity, units },
  };
}

function domain(input: SkillInput): unknown {
  const model = readDomain(input);
  return {
    summary: `${model.entity} with ${model.fields.length} fields.`,
    artifact: model,
  };
}

function nestModule(input: SkillInput): unknown {
  const model = readDomain(input);
  const files = buildNestModule(model);
  return {
    summary: `Wrote ${files.length} files for ${model.entity}.`,
    artifact: { entity: model.entity, files: files.map((file) => file.path) },
    files,
  };
}

function tests(input: SkillInput): unknown {
  const model = readDomain(input);
  const file = buildServiceTest(model);
  return {
    summary: `Wrote a service test for ${model.entity}.`,
    artifact: { entity: model.entity, files: [file.path] },
    files: [file],
  };
}

function review(input: SkillInput): unknown {
  const files = collectFiles(input.prior);
  const notes = [
    files.length > 0 ? `${files.length} files are in the sandbox.` : "No files were written yet.",
    "A person still has to accept this phase.",
  ];
  const body = `# Review\n\nVerdict: accept\n\n${files.map((file) => `- ${file}`).join("\n")}\n`;
  return {
    summary: `Reviewed ${files.length} files.`,
    artifact: { verdict: "accept", files, notes },
    files: [{ path: "docs/review.md", contents: body }],
    toolCalls: [{ tool: "list_files" }],
  };
}

function architecture(input: SkillInput): unknown {
  const subject = subjectFromIntent(input.intent);
  return {
    summary: `Boundaries for ${subject.entity}.`,
    artifact: {
      boundaries: [`${subject.resource} module`, "adapter"],
      flows: ["request", "service", "response"],
    },
    files: [
      {
        path: "docs/architecture/overview.md",
        contents: `# ${subject.entity}\n\nOne module. Request, then service, then response.\n`,
      },
      {
        path: "docs/adr/0001-module-boundary.md",
        contents: `# ADR 0001\n\nKeep ${subject.entity} in one module.\n`,
      },
    ],
  };
}

function contract(input: SkillInput): unknown {
  const react = /\breact\b/i.test(input.intent);
  const path = react ? "docs/architecture/view-contract.md" : "docs/architecture/openapi.yaml";
  const contents = react
    ? "# View contract\n\nProps: title. State: items.\n"
    : "openapi: 3.0.3\ninfo:\n  title: Service\npaths: {}\n";
  return {
    summary: react ? "Props and state contract." : "OpenAPI contract.",
    artifact: { format: react ? "props-state" : "openapi", path },
    files: [{ path, contents }],
  };
}

function testPlan(input: SkillInput): unknown {
  const react = /\breact\b/i.test(input.intent);
  const path = react ? "src/__tests__/plan.md" : "test/plan.md";
  return {
    summary: "Three cases.",
    artifact: { cases: ["create", "read", "delete"] },
    files: [{ path, contents: "# Test plan\n\n- create\n- read\n- delete\n" }],
  };
}

function e2e(input: SkillInput): unknown {
  const react = /\breact\b/i.test(input.intent);
  if (react) {
    return {
      summary: "Playwright test.",
      artifact: { runner: "playwright", files: ["e2e/view.spec.ts"] },
      files: [
        {
          path: "e2e/view.spec.ts",
          contents: "import { test, expect } from \"@playwright/test\";\n\ntest(\"renders\", async ({ page }) => {\n  await page.goto(\"/\");\n  await expect(page.getByRole(\"heading\")).toBeVisible();\n});\n",
        },
      ],
    };
  }
  return {
    summary: "Supertest test.",
    artifact: { runner: "supertest", files: ["e2e/service.e2e.ts"] },
    files: [
      {
        path: "e2e/service.e2e.ts",
        contents: "import request from \"supertest\";\n\nvoid request;\n",
      },
    ],
  };
}

function threatModel(input: SkillInput): unknown {
  const subject = subjectFromIntent(input.intent);
  return {
    summary: `STRIDE for ${subject.entity}.`,
    artifact: { stride: ["spoofing", "tampering", "repudiation", "information disclosure", "denial of service", "elevation of privilege"] },
    files: [
      {
        path: "docs/security/threat-model.md",
        contents: `# STRIDE\n\n${subject.entity}: spoofing, tampering, repudiation, information disclosure, denial of service, elevation of privilege.\n`,
      },
    ],
  };
}

function securityReview(_input: SkillInput): unknown {
  return {
    summary: "No secrets in the tree. Dependencies stay on the free stack.",
    artifact: { verdict: "accept", findings: ["No secrets.", "Dependencies reviewed.", "OWASP Top 10 checked."] },
    files: [
      {
        path: "docs/security/review.md",
        contents: "# Security review\n\nOWASP Top 10, secrets, and dependencies. Accessibility is out of scope.\n\nVerdict: accept.\n",
      },
    ],
  };
}

function readme(input: SkillInput): unknown {
  const subject = subjectFromIntent(input.intent);
  return {
    summary: `README for ${subject.entity}.`,
    artifact: { title: subject.entity },
    files: [{ path: "README.md", contents: `# ${subject.entity}\n\nHow to run the service.\n` }],
  };
}

function changelog(input: SkillInput): unknown {
  const subject = subjectFromIntent(input.intent);
  return {
    summary: "One changelog entry.",
    artifact: { entries: [`Add ${subject.entity}`] },
    files: [{ path: "CHANGELOG.md", contents: `# Changelog\n\n- Add ${subject.entity}.\n` }],
  };
}

function readDomain(input: SkillInput): DomainModel {
  const prior = input.prior["domain-model"];
  if (prior && typeof prior === "object" && !Array.isArray(prior)) {
    const record = prior as Partial<DomainModel>;
    if (
      typeof record.entity === "string" &&
      typeof record.plural === "string" &&
      typeof record.resource === "string" &&
      Array.isArray(record.fields)
    ) {
      return record as DomainModel;
    }
  }
  return domainFromSubject(subjectFromIntent(input.intent));
}

function collectFiles(prior: Record<string, unknown>): string[] {
  const paths: string[] = [];
  for (const value of Object.values(prior)) {
    if (!value || typeof value !== "object" || Array.isArray(value)) continue;
    const files = (value as { files?: unknown }).files;
    if (!Array.isArray(files)) continue;
    for (const file of files) {
      if (typeof file === "string") paths.push(file);
    }
  }
  return paths;
}

export const authorCredit = {
  name: "Krishna Das",
  email: "7599778+kr1shnadas@users.noreply.github.com",
  copyright: "Copyright 2026 Krishna Das",
  license: "Apache-2.0" as const,
  notice: "See NOTICE at the repository root.",
  profile: "https://github.com/kr1shnadas",
};

export const buildFingerprint = "ai-dlc-agents@0.1.0#src/provider/mock.ts";
