import { dateArg, defineTool, nodeId, ok } from "./common.js";

export const listSourcesTool = defineTool({
  name: "list_sources",
  title: "List source IDs",
  description:
    "Which data streams (source IDs) does a node have? Without a date window this lists every source that ever posted — including long-dead ones — so pass a UTC window to see only sources active in that period.",
  inputSchema: {
    nodeId,
    startDate: dateArg("Optional UTC start (YYYY-MM-DD) to only list sources active in a window").optional(),
    endDate: dateArg("Optional UTC end (YYYY-MM-DD), exclusive").optional(),
  },
  handler: async (client, args) => {
    const data = await client.get("/range/sources", {
      nodeId: args.nodeId,
      startDate: args.startDate,
      endDate: args.endDate,
    });
    return ok(data, { nodeId: args.nodeId, count: Array.isArray(data) ? data.length : 0 });
  },
});
