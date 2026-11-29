import { createClaudeProvider } from "./claude.js";
import { createGeminiProvider } from "./gemini.js";
import type { LlmProvider } from "./provider.js";

/** Picks the provider from AI_PROVIDER (gemini | claude). */
export function getProvider(name = process.env.AI_PROVIDER?.trim() || "gemini"): LlmProvider {
  switch (name) {
    case "gemini":
      return createGeminiProvider();
    case "claude":
      return createClaudeProvider();
    default:
      throw new Error(`Unknown AI_PROVIDER "${name}" (expected gemini or claude)`);
  }
}
