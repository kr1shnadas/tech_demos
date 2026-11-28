/**
 * SPDX-License-Identifier: Apache-2.0
 * Copyright 2026 Krishna Das
 *
 * See NOTICE at the repository root.
 *
 * Optional MCP server. A tool that can call MCP uses the same phase state,
 * approval, and audit log as the hook. No model key is required.
 */

import { readFileSync, existsSync } from "node:fs";
import path from "node:path";
import { approvePhase, auditPath, findRoot, readPolicy, readState } from "./engine.mjs";

const root = process.env.DLC_ROOT ? path.resolve(process.env.DLC_ROOT) : findRoot();

const tools = [
  {
    name: "dlc_status",
    description: "Read the active phase, the approvals, and the path prefixes.",
    inputSchema: { type: "object", properties: {} },
  },
  {
    name: "dlc_approve",
    description: "Approve the active phase and open the next one.",
    inputSchema: {
      type: "object",
      properties: {
        phase: { type: "string" },
        actor: { type: "string" },
      },
      required: ["phase", "actor"],
    },
  },
  {
    name: "dlc_audit",
    description: "Read the append-only audit log.",
    inputSchema: { type: "object", properties: {} },
  },
];

function send(message) {
  const json = JSON.stringify(message);
  process.stdout.write(`Content-Length: ${Buffer.byteLength(json)}\r\n\r\n${json}`);
}

function result(id, value) {
  send({
    jsonrpc: "2.0",
    id,
    result: {
      content: [{ type: "text", text: JSON.stringify(value, null, 2) }],
    },
  });
}

function handle(message) {
  if (!message || message.jsonrpc !== "2.0") return;
  if (message.method === "initialize") {
    send({
      jsonrpc: "2.0",
      id: message.id,
      result: {
        protocolVersion: "2024-11-05",
        capabilities: { tools: {} },
        serverInfo: { name: "dlc", version: "0.1.0" },
      },
    });
    return;
  }
  if (message.method === "notifications/initialized") return;
  if (message.method === "tools/list") {
    send({ jsonrpc: "2.0", id: message.id, result: { tools } });
    return;
  }
  if (message.method === "tools/call") {
    const name = message.params?.name;
    const args = message.params?.arguments ?? {};
    try {
      if (name === "dlc_status") {
        result(message.id, { policy: readPolicy(root), state: readState(root) });
        return;
      }
      if (name === "dlc_approve") {
        const state = approvePhase(root, String(args.phase ?? ""), String(args.actor ?? "operator"));
        result(message.id, state);
        return;
      }
      if (name === "dlc_audit") {
        const file = auditPath(root);
        const lines = existsSync(file) ? readFileSync(file, "utf8").split("\n").filter(Boolean) : [];
        result(message.id, lines.map((line) => JSON.parse(line)));
        return;
      }
      send({
        jsonrpc: "2.0",
        id: message.id,
        error: { code: -32601, message: `unknown tool ${name}` },
      });
    } catch (error) {
      send({
        jsonrpc: "2.0",
        id: message.id,
        error: { code: -32000, message: error instanceof Error ? error.message : "call failed." },
      });
    }
  }
}

let buffer = Buffer.alloc(0);
process.stdin.on("data", (chunk) => {
  buffer = Buffer.concat([buffer, chunk]);
  while (true) {
    const text = buffer.toString("utf8");
    const headerEnd = text.indexOf("\r\n\r\n");
    if (headerEnd < 0) return;
    const header = text.slice(0, headerEnd);
    const match = header.match(/Content-Length:\s*(\d+)/i);
    if (!match) return;
    const length = Number(match[1]);
    const start = Buffer.byteLength(text.slice(0, headerEnd + 4));
    if (buffer.length < start + length) return;
    const body = buffer.subarray(start, start + length).toString("utf8");
    buffer = buffer.subarray(start + length);
    handle(JSON.parse(body));
  }
});
