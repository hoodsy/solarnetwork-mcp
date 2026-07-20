#!/usr/bin/env node
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { configFromEnv, createClient, type SnClient } from "./client.js";
import { register } from "./tools/common.js";
import { tools } from "./tools/index.js";

const INSTRUCTIONS = `Read-only access to SolarNetwork datum streams (solar and other DER telemetry).
Public demo node: 108 (data since 2013, time zone Pacific/Auckland; richest source is "DB", a bidirectional meter with wattHours and wattHoursReverse).
Dates are node-local unless a tool says otherwise; end dates are exclusive.
For an unfamiliar node, call get_reportable_interval first, then list_sources.`;

async function main(): Promise<void> {
  let client: SnClient;
  try {
    client = createClient(configFromEnv());
  } catch (err) {
    console.error(err instanceof Error ? err.message : String(err));
    process.exit(1);
  }

  const server = new McpServer({ name: "solarnetwork", version: "0.1.0" }, { instructions: INSTRUCTIONS });
  for (const tool of tools) {
    register(server, client, tool);
  }

  await server.connect(new StdioServerTransport());
  // stdout carries the MCP protocol; diagnostics must go to stderr.
  console.error(`solarnetwork-mcp ready (mode ${client.mode}, ${client.host}, ${tools.length} tools)`);
}

main().catch((err) => {
  console.error("fatal:", err);
  process.exit(1);
});
