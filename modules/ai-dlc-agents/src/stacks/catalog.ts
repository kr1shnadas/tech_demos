/**
 * SPDX-License-Identifier: Apache-2.0
 * Copyright 2026 Krishna Das
 *
 * See NOTICE at the repository root.
 */

import path from "node:path";
import { fileURLToPath } from "node:url";
import { loadKitConfig } from "../config/load-config.js";
import type { KitConfig } from "../config/kit-config.js";

export const stackNames = ["nestjs", "react"] as const;
export type StackName = (typeof stackNames)[number];

const examples: Record<StackName, string> = {
  nestjs: "nestjs-crud.yaml",
  react: "react-ui.yaml",
};

export function stackFile(stack: StackName): string {
  const here = path.dirname(fileURLToPath(import.meta.url));
  return path.resolve(here, "../../examples", examples[stack]);
}

export function loadStack(stack: StackName, profile?: string): KitConfig {
  return loadKitConfig({
    path: stackFile(stack),
    env: profile ? { DLC_PROFILE: profile } : {},
  });
}

export function isStackName(value: string): value is StackName {
  return (stackNames as readonly string[]).includes(value);
}

export const authorCredit = {
  name: "Krishna Das",
  email: "7599778+kr1shnadas@users.noreply.github.com",
  copyright: "Copyright 2026 Krishna Das",
  license: "Apache-2.0" as const,
  notice: "See NOTICE at the repository root.",
  profile: "https://github.com/kr1shnadas",
};

export const buildFingerprint = "ai-dlc-agents@0.1.0#src/stacks/catalog.ts";
