import type { z } from "zod";

export type JsonSchema = Record<string, unknown>;

export type JsonRequest<T> = {
  /** Short name for logs/errors, e.g. "premises". */
  label: string;
  system: string;
  user: string;
  /** Constrains generation on the provider side. */
  schema: JsonSchema;
  /** Validates the parsed JSON on our side (lengths etc. the provider can't enforce). */
  validate: z.ZodType<T>;
};

export interface LlmProvider {
  readonly name: string;
  readonly model: string;
  generateJson<T>(req: JsonRequest<T>): Promise<T>;
}

/** The model answered, but not with usable output (refusal, truncation, invalid JSON/schema). */
export class ProviderOutputError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ProviderOutputError";
  }
}

const RETRYABLE = new Set([408, 409, 429, 500, 502, 503, 504, 529]);
// Overload errors (503 "high demand") can last a while; back off generously.
const BACKOFF_MS = [3000, 10000, 30000, 60000];

/** POST JSON with retries on transient HTTP failures. Returns the parsed body. */
export async function postJson(url: string, headers: Record<string, string>, body: unknown): Promise<unknown> {
  for (let attempt = 0; ; attempt++) {
    let res: Response;
    try {
      res = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json", ...headers }, body: JSON.stringify(body) });
    } catch (err) {
      if (attempt >= BACKOFF_MS.length) throw err;
      await sleep(BACKOFF_MS[attempt]!);
      continue;
    }
    if (res.ok) return res.json();
    const text = await res.text();
    if (RETRYABLE.has(res.status) && attempt < BACKOFF_MS.length) {
      const retryAfter = Number(res.headers.get("retry-after"));
      await sleep(Number.isFinite(retryAfter) && retryAfter > 0 ? retryAfter * 1000 : BACKOFF_MS[attempt]!);
      continue;
    }
    throw new Error(`POST ${url.replace(/key=[^&]+/, "key=***")} -> HTTP ${res.status}: ${text.slice(0, 500)}`);
  }
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

export function parseAndValidate<T>(raw: string, req: JsonRequest<T>, provider: string): T {
  let json: unknown;
  try {
    json = JSON.parse(raw);
  } catch {
    throw new ProviderOutputError(`[${provider}/${req.label}] response is not valid JSON`);
  }
  const result = req.validate.safeParse(json);
  if (!result.success) {
    throw new ProviderOutputError(`[${provider}/${req.label}] schema validation failed: ${result.error.message.slice(0, 800)}`);
  }
  return result.data;
}

export function requireEnv(name: string): string {
  const v = process.env[name]?.trim();
  if (!v) throw new Error(`Missing environment variable ${name} (see .env.example)`);
  return v;
}
