/** SolarQuery client: GET-only fetch wrapper with pub/sec path selection. */

const DEFAULT_HOST = "https://data.solarnetwork.net";
const API_ROOT = "/solarquery/api/v1";
const TIMEOUT_MS = 30_000;
const USER_AGENT = "solarnetwork-mcp/0.1.0 (read-only)";

export type SnMode = "pub" | "sec";

export interface SnConfig {
  host: string;
  token?: string;
  secret?: string;
}

export type SnParams = Record<string, string | number | boolean | undefined>;

export interface SnClient {
  readonly mode: SnMode;
  readonly host: string;
  /** GET a SolarQuery endpoint (path relative to /solarquery/api/v1/{mode}) and return the envelope's `data`. */
  get(path: string, params?: SnParams): Promise<unknown>;
}

export class SnApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly path: string
  ) {
    super(message);
    this.name = "SnApiError";
  }
}

export function configFromEnv(env: NodeJS.ProcessEnv = process.env): SnConfig {
  return {
    host: env.SN_HOST ?? DEFAULT_HOST,
    token: env.SN_TOKEN || undefined,
    secret: env.SN_SECRET || undefined,
  };
}

export function createClient(config: SnConfig, fetchImpl: typeof fetch = fetch): SnClient {
  const mode: SnMode = config.token && config.secret ? "sec" : "pub";
  if (mode === "sec") {
    // sec mode needs SNWS2 signing; fail fast rather than silently querying public data
    throw new Error(
      "SN_TOKEN/SN_SECRET detected, but sec mode is not implemented yet. Unset them to run in pub mode."
    );
  }

  /** Keep credentials out of anything a caller might log. */
  const redact = (text: string): string => {
    let out = text;
    for (const secret of [config.token, config.secret]) {
      if (secret) out = out.split(secret).join("***");
    }
    return out;
  };

  const get = async (path: string, params: SnParams = {}): Promise<unknown> => {
    const search = new URLSearchParams();
    for (const [key, value] of Object.entries(params)) {
      if (value !== undefined) search.set(key, String(value));
    }
    const query = search.toString();
    const pathAndQuery = `${API_ROOT}/${mode}${path}${query ? `?${query}` : ""}`;
    const url = `${config.host}${pathAndQuery}`;

    let res: Response;
    try {
      res = await fetchImpl(url, {
        headers: { Accept: "application/json", "User-Agent": USER_AGENT },
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });
    } catch (err) {
      throw new SnApiError(redact(`request failed: ${String(err)} (GET ${pathAndQuery})`), 0, pathAndQuery);
    }

    const text = await res.text();
    let envelope: { success?: boolean; data?: unknown; message?: string } | undefined;
    try {
      const parsed: unknown = JSON.parse(text);
      if (parsed && typeof parsed === "object") envelope = parsed;
    } catch {
      // non-JSON body → error below
    }

    if (!res.ok || envelope?.success !== true) {
      const detail = envelope?.message ?? (envelope ? "unexpected response" : "non-JSON response");
      throw new SnApiError(
        redact(`SolarNetwork API error ${res.status || ""} ${detail} (GET ${pathAndQuery})`.trim()),
        res.status,
        pathAndQuery
      );
    }
    return envelope.data;
  };

  return { mode, host: config.host, get };
}
