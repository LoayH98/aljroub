// Claude Messages API via raw fetch (project rule: no heavy SDKs).
// Request shape per the Claude API reference: x-api-key + anthropic-version headers,
// JSON output constrained with output_config.format (json_schema).
import { parseAndValidate, postJson, ProviderOutputError, requireEnv, type JsonRequest, type LlmProvider } from "./provider.js";

const URL = "https://api.anthropic.com/v1/messages";
const API_VERSION = "2026-10-21";
const MAX_TOKENS = 16000;

type ClaudeResponse = {
  stop_reason?: string;
  stop_details?: { category?: string | null; explanation?: string } | null;
  content?: Array<{ type: string; text?: string }>;
};

export function createClaudeProvider(): LlmProvider {
  const apiKey = requireEnv("ANTHROPIC_API_KEY");
  const model = requireEnv("CLAUDE_MODEL");
  return {
    name: "claude",
    model,
    async generateJson<T>(req: JsonRequest<T>): Promise<T> {
      // No temperature/top_p: current Haiku rejects non-default sampling parameters.
      const body = {
        model,
        max_tokens: MAX_TOKENS,
        system: req.system,
        messages: [{ role: "user", content: req.user }],
        output_config: { effort: "high", format: { type: "json_schema", schema: req.schema } },
      };
      const res = (await postJson(URL, { "x-api-key": apiKey, "anthropic-version": API_VERSION }, body)) as ClaudeResponse;

      if (res.stop_reason === "refusal") {
        throw new ProviderOutputError(
          `[claude/${req.label}] refused (${res.stop_details?.category ?? "no category"}): ${res.stop_details?.explanation ?? ""}`,
        );
      }
      if (res.stop_reason === "max_tokens") throw new ProviderOutputError(`[claude/${req.label}] hit max_tokens`);
      // Thinking blocks may come first; the answer is in the text block(s).
      const text = (res.content ?? []).filter((b) => b.type === "text").map((b) => b.text ?? "").join("");
      if (!text) throw new ProviderOutputError(`[claude/${req.label}] no text in response (stop_reason=${res.stop_reason})`);
      return parseAndValidate(text, req, "claude");
    },
  };
}
