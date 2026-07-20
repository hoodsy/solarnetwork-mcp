import { describe, expect, it } from "vitest";
import { createClient, SnApiError } from "../src/client.js";
import { fakeFetch, loadFixture } from "./helpers.js";

const HOST = "https://data.solarnetwork.net";

describe("createClient", () => {
  it("infers pub mode without credentials and builds /pub URLs", async () => {
    const fixture = loadFixture("node108-range-interval");
    const { impl, calls } = fakeFetch(() => ({ body: fixture }));
    const client = createClient({ host: HOST }, impl);

    expect(client.mode).toBe("pub");
    await client.get("/range/interval", { nodeId: 108 });
    expect(calls).toEqual([`${HOST}/solarquery/api/v1/pub/range/interval?nodeId=108`]);
  });

  it("skips undefined params", async () => {
    const fixture = loadFixture("node108-range-interval");
    const { impl, calls } = fakeFetch(() => ({ body: fixture }));
    const client = createClient({ host: HOST }, impl);

    await client.get("/range/interval", { nodeId: 108, sourceId: undefined });
    expect(calls[0]).not.toContain("sourceId");
  });

  it("unwraps the success envelope to data", async () => {
    const fixture = loadFixture("node108-range-interval");
    const { impl } = fakeFetch(() => ({ body: fixture }));
    const client = createClient({ host: HOST }, impl);

    const data = (await client.get("/range/interval", { nodeId: 108 })) as { timeZone: string };
    expect(data.timeZone).toBe("Pacific/Auckland");
  });

  it("throws SnApiError with the API message on failure", async () => {
    const stub = loadFixture("error-403-unknown-object");
    const { impl } = fakeFetch(() => ({ status: stub.status, body: stub.body }));
    const client = createClient({ host: HOST }, impl);

    const err = await client.get("/range/interval", { nodeId: 18 }).catch((e) => e);
    expect(err).toBeInstanceOf(SnApiError);
    expect(err.status).toBe(403);
    expect(err.message).toContain("UNKNOWN_OBJECT");
  });

  it("rejects sec mode while it is unimplemented", () => {
    expect(() => createClient({ host: HOST, token: "tok", secret: "sec" })).toThrow(/not implemented/);
  });
});
