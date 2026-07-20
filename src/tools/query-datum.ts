import { z } from "zod";
import { rangeDays } from "../lib/dates.js";
import { defineTool, fail, localDateRange, nodeId, ok, sourceIds, type PagedResults } from "./common.js";

const MAX_ROWS = 500;
const MAX_RAW_DAYS = 7;

export const queryDatumTool = defineTool({
  name: "query_datum",
  title: "Query time series",
  description:
    "Time series for a node between two node-local dates (end exclusive) — answers 'how much / what pattern over time'. Default Day aggregation gives one row per source per day; Hour suits intra-day shape (the API silently coarsens Hour to Day beyond 32 days); None returns raw samples and is refused over 7 days unless allowRaw=true. Responses are capped at 500 rows — when meta.truncated is true, page with offset.",
  inputSchema: {
    nodeId,
    sourceIds,
    ...localDateRange,
    aggregation: z
      .enum(["None", "Hour", "Day", "Month"])
      .default("Day")
      .describe("Bucket size; None = raw samples (guarded, see allowRaw)"),
    allowRaw: z.boolean().default(false).describe("Required to run aggregation=None over ranges longer than 7 days"),
    offset: z.number().int().min(0).default(0).describe("Row offset for paging when a previous call was truncated"),
  },
  handler: async (client, args) => {
    const days = rangeDays(args.startDate, args.endDate);
    if (!(days > 0)) {
      return fail("endDate must be after startDate");
    }
    if (args.aggregation === "None" && days > MAX_RAW_DAYS && !args.allowRaw) {
      return fail(
        `Refusing raw data (aggregation=None) over ${days.toFixed(1)} days — raw streams can be enormous. ` +
          `Narrow the range to <= ${MAX_RAW_DAYS} days, use Hour/Day aggregation, or set allowRaw=true.`
      );
    }
    const paged = (await client.get("/datum/list", {
      nodeId: args.nodeId,
      sourceIds: args.sourceIds?.join(","),
      localStartDate: args.startDate,
      localEndDate: args.endDate,
      // The API has no "None" value: raw data = omitted aggregation parameter.
      aggregation: args.aggregation === "None" ? undefined : args.aggregation,
      max: MAX_ROWS,
      offset: args.offset > 0 ? args.offset : undefined,
    })) as PagedResults;
    const results = paged.results ?? [];
    const offset = paged.startingOffset ?? args.offset;
    const truncated =
      typeof paged.totalResults === "number"
        ? offset + results.length < paged.totalResults
        : results.length === MAX_ROWS;
    return ok(results, {
      nodeId: args.nodeId,
      sourceIds: args.sourceIds ?? [],
      aggregation: args.aggregation,
      count: results.length,
      totalResults: paged.totalResults,
      offset,
      truncated,
    });
  },
});
