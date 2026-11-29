// Gemini generateContent via raw fetch. Shape per the current REST docs:
// x-goog-api-key header, system_instruction, generationConfig.responseFormat.text (APPLICATION_JSON + schema).
// Note: Google now labels generateContent "legacy" (still supported) in favour of the Interactions API.
import { parseAndValidate, postJson, ProviderOutputError, requireEnv, type JsonRequest, type LlmProvider } from "./provider.js";

const BASE = "https://generativelanguage.googleapis.com/v1beta/models";

type GeminiResponse = {
  promptFeedback?: { blockReason?: string };
  candidates?: Array<{
    finishReason?: string;
    content?: { parts?: Array<{ text?: string; thought?: boolean }> };
  }>;
};

export function createGeminiProvider(): LlmProvider {
  const apiKey = requireEnv("GEMINI_API_KEY");
  const model = requireEnv("GEMINI_MODEL");
  return {
    name: "gemini",
    model,
    async generateJson<T>(req: JsonRequest<T>): Promise<T> {
      const body = {
        system_instruction: { parts: [{ text: req.system }] },
        contents: [{ role: "user", parts: [{ text: req.user }] }],
        generationConfig: {
          responseFormat: { text: { mimeType: "APPLICATION_JSON", schema: req.schema } },
        },
      };
      const res = (await postJson(`${BASE}/${encodeURIComponent(model)}:generateContent`, { "x-goog-api-key": apiKey }, body)) as GeminiResponse;

      if (res.promptFeedback?.blockReason) {
        throw new ProviderOutputError(`[gemini/${req.label}] prompt blocked: ${res.promptFeedback.blockReason}`);
      }
      const cand = res.candidates?.[0];
      if (!cand) throw new ProviderOutputError(`[gemini/${req.label}] no candidates`);
      if (cand.finishReason && cand.finishReason !== "STOP") {
        throw new ProviderOutputError(`[gemini/${req.label}] finishReason=${cand.finishReason}`);
      }
      const text = (cand.content?.parts ?? []).filter((p) => !p.thought).map((p) => p.text ?? "").join("");
      if (!text) throw new ProviderOutputError(`[gemini/${req.label}] empty response`);
      return parseAndValidate(text, req, "gemini");
    },
  };
}
