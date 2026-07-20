import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import type { CallToolResult } from "@modelcontextprotocol/sdk/types.js";
import { z, type ZodRawShape } from "zod";
import { SnApiError, type SnClient } from "../client.js";
import { DATE_PATTERN } from "../lib/dates.js";

/** Tool metadata plus a pure handler; the explicit client lets tests call handlers directly. */
export interface ToolDef<Shape extends ZodRawShape = ZodRawShape> {
  name: string;
  title: string;
  description: string;
  inputSchema: Shape;
  handler: (client: SnClient, args: z.objectOutputType<Shape, z.ZodTypeAny>) => Promise<CallToolResult>;
}

/** Wrap a tool's handler so thrown client errors become clean isError results. */
export function defineTool<Shape extends ZodRawShape>(def: ToolDef<Shape>): ToolDef<Shape> {
  return {
    ...def,
    async handler(client, args) {
      try {
        return await def.handler(client, args);
      } catch (err) {
        return fail(err instanceof SnApiError ? err.message : `tool failed: ${String(err)}`);
      }
    },
  };
}

/** Every tool is read-only, so annotations are applied uniformly. */
export function register(server: McpServer, client: SnClient, tool: ToolDef<any>): void {
  server.registerTool(
    tool.name,
    {
      title: tool.title,
      description: tool.description,
      inputSchema: tool.inputSchema,
      annotations: { readOnlyHint: true, openWorldHint: true },
    },
    (args: Record<string, any>) => tool.handler(client, args)
  );
}

// Input fragments shared across tools.
export const nodeId = z.number().int().positive().describe("SolarNetwork node ID (public demo node: 108)");
export const sourceIds = z.array(z.string()).optional().describe("Source IDs to include; omit for all");
export const dateArg = (description: string) => z.string().regex(DATE_PATTERN).describe(description);
export const localDateRange = {
  startDate: dateArg("Node-local start, inclusive (YYYY-MM-DD or YYYY-MM-DDTHH:mm)"),
  endDate: dateArg("Node-local end, exclusive"),
};

/** Paged results object returned by SolarQuery list-style endpoints. */
export interface PagedResults {
  totalResults?: number;
  startingOffset?: number;
  returnedResultCount?: number;
  results?: unknown[];
}

/** Tools answer { data, meta } as compact JSON to keep token cost down. */
export function ok(data: unknown, meta: Record<string, unknown>): CallToolResult {
  return { content: [{ type: "text", text: JSON.stringify({ data, meta }) }] };
}

/** Unwrap a paged envelope to its rows, appending a row count to the meta. */
export function okPaged(paged: unknown, meta: Record<string, unknown>): CallToolResult {
  const results = (paged as PagedResults).results ?? [];
  return ok(results, { ...meta, count: results.length });
}

export function fail(message: string): CallToolResult {
  return { content: [{ type: "text", text: message }], isError: true };
}
