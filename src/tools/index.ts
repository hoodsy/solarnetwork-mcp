import type { ToolDef } from "./common.js";
import { getReportableIntervalTool } from "./get-reportable-interval.js";
import { listSourcesTool } from "./list-sources.js";
import { getLatestTool } from "./get-latest.js";
import { queryDatumTool } from "./query-datum.js";
import { getMeterReadingTool } from "./get-meter-reading.js";

/** All tools, in the order agents see them in tools/list. */
export const tools: ToolDef<any>[] = [
  getReportableIntervalTool,
  listSourcesTool,
  getLatestTool,
  queryDatumTool,
  getMeterReadingTool,
];
