// Output contracts for the three AI steps (premises -> script -> critique).
// zod schemas validate (incl. lengths); the hand-written JSON Schemas are what the providers
// constrain generation with (neither Claude nor Gemini accept min/maxLength there).
import { z } from "zod";
import { chatEventSchema } from "../../remotion/types.js";

// ---------- Step 1: premises ----------

export const premiseSchema = z.object({
  title: z.string(),
  setup: z.string(),
  innocentAtStake: z.string(),
  escalation: z.string(),
  plantedDetail: z.string(),
  payoff: z.string(),
  whyAyahLands: z.string(),
});
export type Premise = z.infer<typeof premiseSchema>;

export const premisesResultSchema = z.object({
  premises: z.array(premiseSchema).min(3),
  chosenIndex: z.number().int().min(0),
  reason: z.string(),
});
export type PremisesResult = z.infer<typeof premisesResultSchema>;

// ---------- Step 2: script ----------

export const episodeScriptSchema = z.object({
  title: z.string().max(60),
  hook: z.string().max(80),
  before: z.array(chatEventSchema),
  pause: z.object({ question: z.string(), optionA: z.string(), optionB: z.string() }),
  after: z.array(chatEventSchema),
  cta: z.string().max(90),
  summary: z.string().max(200),
  social: z.object({ description: z.string(), hashtags: z.array(z.string()) }),
});
export type EpisodeScript = z.infer<typeof episodeScriptSchema>;

// ---------- Step 3: critique ----------

export const CRITERIA = [
  "hook",
  "stakes",
  "ayahFit",
  "characters",
  "plantAndPayoff",
  "logic",
  "humor",
  "dialect",
  "cta",
] as const;
export type Criterion = (typeof CRITERIA)[number];

export const critiqueSchema = z.object({
  scores: z.object(Object.fromEntries(CRITERIA.map((c) => [c, z.number()])) as Record<Criterion, z.ZodNumber>),
  overall: z.number(),
  strongest: z.string(),
  fixes: z.array(z.string()),
});
export type Critique = z.infer<typeof critiqueSchema>;

// ---------- JSON Schemas sent to the providers ----------

type JsonSchema = Record<string, unknown>;

const str = (description?: string): JsonSchema => (description ? { type: "string", description } : { type: "string" });
const obj = (properties: Record<string, JsonSchema>, required = Object.keys(properties)): JsonSchema => ({
  type: "object",
  properties,
  required,
  additionalProperties: false,
});

export const premisesJsonSchema: JsonSchema = obj({
  premises: {
    type: "array",
    description: "5 concrete premises",
    items: obj({
      title: str("short catchy working title"),
      setup: str("the concrete trigger in the group: what exactly happens, with specific details"),
      innocentAtStake: str("who could get hurt or wronged, or which relationship is at risk, if the group acts wrongly"),
      escalation: str("how it gets worse message by message until the decision point"),
      plantedDetail: str("a specific detail planted early that comes back as a punchline at the end"),
      payoff: str("how the resolution lands, including the callback to the planted detail"),
      whyAyahLands: str("why the ayah's meaning (from the tafsir) is exactly the answer to this moment"),
    }),
  },
  chosenIndex: { type: "integer", description: "0-based index of the strongest premise" },
  reason: str("why it is the strongest"),
});

export function chatEventJsonSchema(senderIds: string[]): JsonSchema {
  const from = { type: "string", enum: senderIds };
  const characterFrom = { type: "string", enum: senderIds.filter((id) => id !== "viewer") };
  const idx = (description: string): JsonSchema => ({ type: "integer", description });
  return {
    anyOf: [
      obj(
        {
          type: { type: "string", enum: ["text"] },
          from,
          text: str("max 90 characters"),
          replyTo: idx("optional: index in the combined list [...before, ...after] of an EARLIER message being replied to"),
        },
        ["type", "from", "text"],
      ),
      obj({ type: { type: "string", enum: ["forwarded"] }, from: characterFrom, text: str("max 90 characters") }),
      obj({
        type: { type: "string", enum: ["voice"] },
        from: characterFrom,
        seconds: { type: "integer", description: "voice note length in seconds, 2-15" },
        caption: str("transcript shown under the voice note, max 90 characters"),
      }),
      obj({ type: { type: "string", enum: ["sticker"] }, from: characterFrom, emoji: str("one emoji") }),
      obj({
        type: { type: "string", enum: ["image"] },
        from: characterFrom,
        description: str("what the (placeholder) image shows; no real people, faces or brands"),
      }),
      obj({
        type: { type: "string", enum: ["poll"] },
        from: characterFrom,
        question: str(),
        options: { type: "array", items: str(), description: "2-4 options" },
      }),
      obj({ type: { type: "string", enum: ["deleted"] }, from: characterFrom }),
      obj({
        type: { type: "string", enum: ["reaction"] },
        from: characterFrom,
        target: idx("index in the combined list [...before, ...after] of an EARLIER message"),
        emoji: str("one emoji"),
      }),
      obj({ type: { type: "string", enum: ["system"] }, text: str('e.g. "زياد غادر المجموعة"') }),
    ],
  };
}

export function episodeScriptJsonSchema(senderIds: string[]): JsonSchema {
  const event = chatEventJsonSchema(senderIds);
  return obj({
    title: str("catchy title, max 60 characters"),
    hook: str("exactly the text of the first message in `before`, max 80 characters"),
    before: { type: "array", items: event },
    pause: obj({ question: str(), optionA: str("the tempting wrong choice"), optionB: str("the right choice") }),
    after: { type: "array", items: event },
    cta: str("question to viewers, max 90 characters"),
    summary: str("continuity summary for future episodes, max 200 characters"),
    social: obj({ description: str("video description"), hashtags: { type: "array", items: str() } }),
  });
}

export const critiqueJsonSchema: JsonSchema = obj({
  scores: obj(Object.fromEntries(CRITERIA.map((c) => [c, { type: "number", description: "1-10" }]))),
  overall: { type: "number", description: "1-10, honest; 8+ means ready to publish" },
  strongest: str("the single best moment"),
  fixes: { type: "array", items: str(), description: "concrete changes that would raise the score; empty if none" },
});
