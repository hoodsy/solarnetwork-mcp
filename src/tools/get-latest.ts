import { dateArg, defineTool, nodeId, okPaged, sourceIds } from "./common.js";

export const getLatestTool = defineTool({
  name: "get_latest",
  title: "Most recent datum",
  description:
    "What is the most recent datum for each of a node's sources, and when was it recorded? Values are the device's own property map (e.g. watts, wattHours) passed through as-is — property names are the only unit hints; do not invent units. Sources silent for ~90 days are omitted unless you pass sinceDate to look further back.",
  inputSchema: {
    nodeId,
    sourceIds,
    sinceDate: dateArg("UTC date to look back to; without it the API only considers the last ~90 days").optional(),
  },
  handler: async (client, args) => {
    const paged = await client.get("/datum/mostRecent", {
      nodeId: args.nodeId,
      sourceIds: args.sourceIds?.join(","),
      startDate: args.sinceDate,
    });
    return okPaged(paged, { nodeId: args.nodeId, sourceIds: args.sourceIds ?? [] });
  },
});
