import { z } from "zod";
import { rangeDays } from "../lib/dates.js";
import { defineTool, fail, localDateRange, nodeId, okPaged } from "./common.js";

const READING_TYPE = "NearestDifference";

export const getMeterReadingTool = defineTool({
  name: "get_meter_reading",
  title: "Meter reading over a period",
  description:
    "How much energy (or any accumulating meter property, e.g. wattHours) was used or generated between two node-local dates? Computes a meter-style difference between readings nearest the period boundaries — the natural fit for 'total for June'. Each row shows the difference plus the _start/_end raw readings; only sources with accumulating properties appear.",
  inputSchema: {
    nodeId,
    sourceId: z
      .string()
      .optional()
      .describe("Single source ID; omit to get one reading per source that has accumulating properties"),
    ...localDateRange,
  },
  handler: async (client, args) => {
    if (!(rangeDays(args.startDate, args.endDate) > 0)) {
      return fail("endDate must be after startDate");
    }
    const paged = await client.get("/datum/reading", {
      nodeId: args.nodeId,
      sourceId: args.sourceId,
      readingType: READING_TYPE,
      localStartDate: args.startDate,
      localEndDate: args.endDate,
    });
    return okPaged(paged, { nodeId: args.nodeId, sourceId: args.sourceId, readingType: READING_TYPE });
  },
});
