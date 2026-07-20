import { readFileSync } from "node:fs";
import type { CallToolResult } from "@modelcontextprotocol/sdk/types.js";

/** Load a captured SolarQuery response fixture. */
export function loadFixture<T = any>(name: string): T {
  const url = new URL(`./fixtures/${name}.json`, import.meta.url);
  return JSON.parse(readFileSync(url, "utf8")) as T;
}

/** A fetch double that records every requested URL. Tests never hit the network. */
export function fakeFetch(handler: (url: string) => { status?: number; body: unknown }) {
  const calls: string[] = [];
  const impl = (async (input: unknown) => {
    const url = String(input);
    calls.push(url);
    const { status = 200, body } = handler(url);
    return new Response(typeof body === "string" ? body : JSON.stringify(body), {
      status,
      headers: { "content-type": "application/json" },
    });
  }) as typeof fetch;
  return { impl, calls };
}

/** Parse the { data, meta } envelope out of a tool result. */
export function envelope(result: CallToolResult): { data: any; meta: any } {
  const block = result.content[0] as { type: string; text: string };
  return JSON.parse(block.text);
}
