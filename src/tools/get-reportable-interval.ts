import { z } from "zod";
import { defineTool, nodeId, ok } from "./common.js";

export const getReportableIntervalTool = defineTool({
  name: "get_reportable_interval",
  title: "Reportable date range",
  description:
    "What date range does a node have data for? Call this first for an unfamiliar node so you never query an empty range. Returns startDate/endDate in the node's local time zone, the timeZone name, and day/month/year counts.",
  inputSchema: {
    nodeId,
    sourceId: z.string().optional().describe("Optional source ID to limit the interval to"),
  },
  handler: async (client, args) => {
    const data = await client.get("/range/interval", { nodeId: args.nodeId, sourceId: args.sourceId });
    return ok(data, { nodeId: args.nodeId, sourceId: args.sourceId });
  },
});
