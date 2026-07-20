import { afterEach, beforeAll, describe, expect, it } from "vitest";
import type { CallToolResult } from "@modelcontextprotocol/sdk/types.js";
import { configFromEnv, createClient, type SnClient } from "../src/client.js";
import { lastFullMonthWindow, type MonthWindow } from "../src/lib/dates.js";
import { getLatestTool } from "../src/tools/get-latest.js";
import { getMeterReadingTool } from "../src/tools/get-meter-reading.js";
import { getReportableIntervalTool } from "../src/tools/get-reportable-interval.js";
import { listSourcesTool } from "../src/tools/list-sources.js";
import { queryDatumTool } from "../src/tools/query-datum.js";

// The repo's only live-network suite. Opt in with SMOKE=1 (npm run smoke).
const NODE_ID = 108;
const getLatest = getLatestTool.handler;
const getMeterReading = getMeterReadingTool.handler;
const getReportableInterval = getReportableIntervalTool.handler;
const listSources = listSourcesTool.handler;
const queryDatum = queryDatumTool.handler;
const LIVE = { timeout: 45_000 };

function unwrap(result: CallToolResult): { data: any; meta: any } {
  const text = (result.content[0] as { text: string }).text;
  if (result.isError) throw new Error(text);
  return JSON.parse(text);
}

describe.skipIf(!process.env.SMOKE)("smoke: live demo node", () => {
  let client: SnClient;
  let window: MonthWindow | undefined;

  beforeAll(() => {
    client = createClient(configFromEnv());
  });

  afterEach(async () => {
    // rate-limit politeness between live calls
    await new Promise((r) => setTimeout(r, 500));
  });

  it("get_reportable_interval returns a live range", LIVE, async () => {
    const { data } = unwrap(await getReportableInterval(client, { nodeId: NODE_ID }));
    expect(data.timeZone).toBeTruthy();
    window = lastFullMonthWindow(data.endDate);
    expect(window).toBeDefined();
  });

  it("list_sources includes the DB meter", LIVE, async () => {
    const { data, meta } = unwrap(await listSources(client, { nodeId: NODE_ID }));
    expect(meta.count).toBeGreaterThan(0);
    expect(data).toContain("DB");
  });

  it("get_latest returns recent datum", LIVE, async () => {
    const { meta } = unwrap(await getLatest(client, { nodeId: NODE_ID }));
    expect(meta.count).toBeGreaterThan(0);
  });

  it("query_datum returns a full month of Day rows", LIVE, async () => {
    expect(window).toBeDefined();
    const { meta } = unwrap(
      await queryDatum(client, {
        nodeId: NODE_ID,
        startDate: window!.start,
        endDate: window!.end,
        aggregation: "Day",
        allowRaw: false,
        offset: 0,
      })
    );
    expect(meta.count).toBeGreaterThanOrEqual(28);
    expect(meta.truncated).toBe(false);
  });

  it("get_meter_reading returns wattHours differences", LIVE, async () => {
    expect(window).toBeDefined();
    const { data, meta } = unwrap(
      await getMeterReading(client, {
        nodeId: NODE_ID,
        startDate: window!.start,
        endDate: window!.end,
      })
    );
    expect(meta.count).toBeGreaterThan(0);
    expect(data[0]).toHaveProperty("wattHours");
  });
});
