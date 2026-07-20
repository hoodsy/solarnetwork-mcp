import { describe, expect, it } from "vitest";
import { createClient } from "../src/client.js";
import { getReportableIntervalTool } from "../src/tools/get-reportable-interval.js";
import { listSourcesTool } from "../src/tools/list-sources.js";
import { getLatestTool } from "../src/tools/get-latest.js";
import { queryDatumTool } from "../src/tools/query-datum.js";
import { getMeterReadingTool } from "../src/tools/get-meter-reading.js";
import { envelope, fakeFetch, loadFixture } from "./helpers.js";

const HOST = "https://data.solarnetwork.net";
const getReportableInterval = getReportableIntervalTool.handler;
const listSources = listSourcesTool.handler;
const getLatest = getLatestTool.handler;
const queryDatum = queryDatumTool.handler;
const getMeterReading = getMeterReadingTool.handler;

function clientFor(fixtureName: string, status = 200) {
  const fixture = loadFixture(fixtureName);
  const { impl, calls } = fakeFetch(() => ({ status, body: fixture }));
  return { client: createClient({ host: HOST }, impl), calls };
}

describe("get_reportable_interval", () => {
  it("passes the interval through with node meta", async () => {
    const { client } = clientFor("node108-range-interval");
    const result = await getReportableInterval(client, { nodeId: 108 });

    expect(result.isError).toBeUndefined();
    const { data, meta } = envelope(result);
    expect(data.dayCount).toBe(4785);
    expect(data.timeZone).toBe("Pacific/Auckland");
    expect(meta.nodeId).toBe(108);
  });

  it("surfaces API errors as isError results", async () => {
    const stub = loadFixture("error-403-unknown-object");
    const { impl } = fakeFetch(() => ({ status: stub.status, body: stub.body }));
    const client = createClient({ host: HOST }, impl);

    const result = await getReportableInterval(client, { nodeId: 18 });
    expect(result.isError).toBe(true);
    expect((result.content[0] as { text: string }).text).toContain("UNKNOWN_OBJECT");
  });
});

describe("list_sources", () => {
  it("returns the source ID array with a count", async () => {
    const { client } = clientFor("node108-range-sources");
    const result = await listSources(client, { nodeId: 108 });

    const { data, meta } = envelope(result);
    expect(data).toEqual(["A", "B", "C", "DB", "Main", "OfficeTemp"]);
    expect(meta.count).toBe(6);
  });
});

describe("get_latest", () => {
  it("returns one datum per active source, properties as-is", async () => {
    const { client } = clientFor("node108-datum-mostRecent");
    const result = await getLatest(client, { nodeId: 108 });

    const { data, meta } = envelope(result);
    expect(meta.count).toBe(5);
    const db = data.find((d: any) => d.sourceId === "DB");
    expect(db.watts).toBe(23866);
    expect(db.wattHoursReverse).toBe(3701264);
  });

  it("passes sinceDate through as startDate for quiet sources", async () => {
    const { client, calls } = clientFor("node108-datum-mostRecent");
    await getLatest(client, { nodeId: 108, sinceDate: "2013-06-13" });
    expect(calls[0]).toContain("startDate=2013-06-13");
  });
});

describe("query_datum", () => {
  const june = { startDate: "2026-06-01", endDate: "2026-07-01" };

  it("queries Day aggregation with an explicit max and local dates", async () => {
    const { client, calls } = clientFor("node108-datum-list-day");
    const result = await queryDatum(client, {
      nodeId: 108,
      ...june,
      aggregation: "Day",
      allowRaw: false,
      offset: 0,
    });

    const { data, meta } = envelope(result);
    expect(calls[0]).toContain("aggregation=Day");
    expect(calls[0]).toContain("max=500");
    expect(calls[0]).toContain("localStartDate=2026-06-01");
    expect(data).toHaveLength(150);
    expect(meta).toMatchObject({ nodeId: 108, aggregation: "Day", count: 150, totalResults: 150, truncated: false });
  });

  it("flags truncation when the server returns a partial page", async () => {
    // day-paged fixture: totalResults 150, returnedResultCount 5
    const { client } = clientFor("node108-datum-list-day-paged");
    const result = await queryDatum(client, {
      nodeId: 108,
      ...june,
      aggregation: "Day",
      allowRaw: false,
      offset: 0,
    });

    const { meta } = envelope(result);
    expect(meta.truncated).toBe(true);
    expect(meta.count).toBe(5);
    expect(meta.totalResults).toBe(150);
  });

  it("refuses raw (None) over long ranges without allowRaw — and never calls the API", async () => {
    const { client, calls } = clientFor("node108-datum-list-day");
    const result = await queryDatum(client, {
      nodeId: 108,
      ...june,
      aggregation: "None",
      allowRaw: false,
      offset: 0,
    });

    expect(result.isError).toBe(true);
    expect((result.content[0] as { text: string }).text).toMatch(/allowRaw/);
    expect(calls).toHaveLength(0);
  });

  it("maps None to an omitted aggregation param for short ranges", async () => {
    const { client, calls } = clientFor("node108-datum-list-hour");
    await queryDatum(client, {
      nodeId: 108,
      startDate: "2026-06-15",
      endDate: "2026-06-16",
      aggregation: "None",
      allowRaw: false,
      offset: 0,
    });
    expect(calls[0]).not.toContain("aggregation=");
  });

  it("rejects reversed date ranges before calling the API", async () => {
    const { client, calls } = clientFor("node108-datum-list-day");
    const result = await queryDatum(client, {
      nodeId: 108,
      startDate: "2026-07-01",
      endDate: "2026-06-01",
      aggregation: "Day",
      allowRaw: false,
      offset: 0,
    });
    expect(result.isError).toBe(true);
    expect(calls).toHaveLength(0);
  });
});

describe("get_meter_reading", () => {
  it("returns NearestDifference readings for accumulating sources only", async () => {
    const { client, calls } = clientFor("node108-datum-reading-month");
    const result = await getMeterReading(client, {
      nodeId: 108,
      startDate: "2026-06-01",
      endDate: "2026-07-01",
    });

    const { data, meta } = envelope(result);
    expect(calls[0]).toContain("readingType=NearestDifference");
    expect(meta.count).toBe(2);
    const db = data.find((d: any) => d.sourceId === "DB");
    expect(db.wattHours).toBe(4769053);
    expect(db.wattHours_start).toBe(314047196);
    expect(db.wattHours_end).toBe(318816249);
  });
});
