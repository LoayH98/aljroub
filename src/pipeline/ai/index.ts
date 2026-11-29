// generateEpisodeScript: premises -> script -> critique, with guards and up to 3 script attempts.
import type { Character } from "../../remotion/types.js";
import { chatBudget, type ChatBudget } from "./budget.js";
import { checkScript } from "./guards.js";
import { eventChars } from "../../remotion/timeline.js";
import {
  critiquePrompt,
  critiqueToFeedback,
  CRITIC_SYSTEM,
  premisesPrompt,
  revisionPrompt,
  scriptPrompt,
  SYSTEM_PROMPT,
  type PromptContext,
} from "./prompt.js";
import { ProviderOutputError, type LlmProvider } from "./provider.js";
import {
  critiqueJsonSchema,
  critiqueSchema,
  episodeScriptJsonSchema,
  episodeScriptSchema,
  premisesJsonSchema,
  premisesResultSchema,
  type Critique,
  type EpisodeScript,
  type Premise,
} from "./schema.js";

export const MAX_SCRIPT_ATTEMPTS = 3;
export const MIN_SCORE = 8;

/** Event types rotated as the "suggested event" so episodes don't all look the same. */
export const SUGGESTED_EVENTS = [
  "رسالة صوتية (voice)",
  "رد على رسالة (replyTo)",
  "تفاعل على رسالة (reaction)",
  "صورة (image)",
  "تصويت داخل الجروب (poll)",
  "رسالة محذوفة (deleted)",
  "حدا غادر أو انضم للجروب (system)",
] as const;

export type GenerateInput = {
  topic: string;
  situations: string[];
  tafsir: string;
  ayahDurationsSec: number[];
  characters: Character[];
  mistakeCharacter: string;
  suggestedEvent: string;
  recentSummaries: string[];
  viewerComment?: { name: string; text: string } | null;
  blocklist: string[];
};

export type Attempt = {
  n: number;
  outcome: "provider_error" | "guard_failed" | "low_score" | "passed";
  issues: string[];
  overall?: number;
};

export type GenerateResult = {
  script: EpisodeScript;
  premise: Premise;
  allPremises: Premise[];
  critique: Critique;
  budget: ChatBudget;
  /** False when no attempt passed (overall and logic >= MIN_SCORE); the best guard-valid script is returned anyway. */
  passed: boolean;
  attempts: Attempt[];
  provider: string;
  model: string;
};

type Log = (msg: string) => void;

/** An incoherent story fails regardless of the overall score. */
const passes = (c: Critique) => c.overall >= MIN_SCORE && c.scores.logic >= MIN_SCORE;
const score = (c: Critique) => Math.min(c.overall, c.scores.logic);

export async function generateEpisodeScript(
  input: GenerateInput,
  provider: LlmProvider,
  log: Log = () => {},
): Promise<GenerateResult> {
  const ctx: PromptContext = {
    topic: input.topic,
    situations: input.situations,
    tafsir: input.tafsir,
    characters: input.characters,
    mistakeCharacter: input.mistakeCharacter,
    suggestedEvent: input.suggestedEvent,
    recentSummaries: input.recentSummaries,
    viewerComment: input.viewerComment ?? null,
  };
  const budget = chatBudget(input.ayahDurationsSec, input.tafsir);
  const senderIds = [...input.characters.map((c) => c.id), ...(input.viewerComment ? ["viewer"] : [])];
  const guardCtx = {
    characterIds: input.characters.map((c) => c.id),
    ayahDurationsSec: input.ayahDurationsSec,
    tafsir: input.tafsir,
    blocklist: input.blocklist,
    viewerComment: input.viewerComment ?? null,
  };

  log(`budget: dialogue ≈${budget.chatSec.toFixed(0)}s (~${budget.beforeCount} before / ~${budget.afterCount} after)`);

  // Step 1: premises
  const premises = await provider.generateJson({
    label: "premises",
    system: SYSTEM_PROMPT,
    user: premisesPrompt(ctx),
    schema: premisesJsonSchema,
    validate: premisesResultSchema,
  });
  const premise = premises.premises[Math.min(premises.chosenIndex, premises.premises.length - 1)]!;
  log(`premise: ${premise.title}`);

  // Steps 2 + 3: script, guards, critique — revise until it passes or attempts run out.
  const attempts: Attempt[] = [];
  let best: { script: EpisodeScript; critique: Critique } | null = null;
  let previous: EpisodeScript | null = null;
  let feedback: string[] = [];

  for (let n = 1; n <= MAX_SCRIPT_ATTEMPTS; n++) {
    let script: EpisodeScript;
    try {
      script = await provider.generateJson({
        label: `script#${n}`,
        system: SYSTEM_PROMPT,
        user: previous ? revisionPrompt(ctx, premise, budget, previous, feedback) : scriptPrompt(ctx, premise, budget),
        schema: episodeScriptJsonSchema(senderIds),
        validate: episodeScriptSchema,
      });
    } catch (err) {
      if (!(err instanceof ProviderOutputError)) throw err;
      attempts.push({ n, outcome: "provider_error", issues: [err.message] });
      log(`attempt ${n}: ${err.message}`);
      continue;
    }

    const issues = checkScript(script, guardCtx);
    if (issues.some((i) => i.includes("limit"))) {
      const total = [...script.before, ...script.after].reduce((n, e) => n + eventChars(e), 0);
      issues.push(`مجموع الحروف بمسودتك ${total} والمسموح ${budget.maxTotalChars}: قصّر الرسائل أو احذف رسائل مش ضرورية`);
    }
    if (issues.length > 0) {
      attempts.push({ n, outcome: "guard_failed", issues });
      log(`attempt ${n}: rejected by guards (${issues.length}): ${issues.join(" | ")}`);
      previous = script;
      feedback = issues;
      continue;
    }

    const critique = await provider.generateJson({
      label: `critique#${n}`,
      system: CRITIC_SYSTEM,
      user: critiquePrompt(ctx, script),
      schema: critiqueJsonSchema,
      validate: critiqueSchema,
    });
    if (!best || score(critique) > score(best.critique)) best = { script, critique };

    if (passes(critique)) {
      attempts.push({ n, outcome: "passed", issues: [], overall: critique.overall });
      log(`attempt ${n}: passed (${critique.overall}/10)`);
      break;
    }
    const fixes = critiqueToFeedback(critique);
    attempts.push({ n, outcome: "low_score", issues: fixes, overall: critique.overall });
    log(`attempt ${n}: ${critique.overall}/10, revising`);
    previous = script;
    feedback = fixes;
  }

  if (!best) {
    throw new Error(`No valid script after ${MAX_SCRIPT_ATTEMPTS} attempts:\n${attempts.map((a) => `#${a.n} ${a.outcome}: ${a.issues.join(" | ")}`).join("\n")}`);
  }
  return {
    script: best.script,
    premise,
    allPremises: premises.premises,
    critique: best.critique,
    budget,
    passed: passes(best.critique),
    attempts,
    provider: provider.name,
    model: provider.model,
  };
}
