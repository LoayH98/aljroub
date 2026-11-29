// Processes Telegram updates: review buttons and commands. Network access goes through `deps`
// so the logic (security check, state transitions) is testable without Telegram.
import type { Episode } from "../pipeline/buildEpisode.js";
import { pickTopic } from "../pipeline/pickTopic.js";
import type { EpisodeStatus, HistoryEntry, State } from "../pipeline/state.js";
import type { Topic } from "../pipeline/topics.js";
import type { TgUpdate } from "./api.js";
import { HELP_TEXT, parseCallback, parseCommand } from "./commands.js";

export type PollDeps = {
  /** Only updates from this chat are processed; everything else is ignored. */
  allowedChatId: string;
  sendMessage(text: string): Promise<unknown>;
  sendVideoById(fileId: string): Promise<unknown>;
  answerCallbackQuery(id: string, text?: string): Promise<unknown>;
  editCaption(chat: number, messageId: number, caption: string): Promise<unknown>;
  loadEpisode(id: string): Promise<Episode | null>;
  requestRegen(topicId: string): Promise<"dispatched" | "queued">;
  log?(msg: string): void;
};

export type PollResult = { state: State; topics: Topic[]; processed: number; ignored: number };

const STATUS_AR: Record<EpisodeStatus, string> = {
  pending_review: "⏳ بانتظار المراجعة",
  approved: "✅ موافق",
  skipped: "❌ متخطاة",
  regenerating: "🔁 إعادة توليد",
  failed: "⚠️ فشلت",
};

export function sourcesLine(ep: Episode): string {
  return `المصادر: نص الآية من Quran.com · التفسير الميسر عبر alquran.cloud · التلاوة بصوت ${ep.reciterName} من everyayah.com`;
}

export function statusText(state: State, topics: Topic[]): string {
  const recent = state.history.slice(-5).reverse();
  let next: string;
  try {
    const t = pickTopic(topics, { forcedId: state.nextTopicId });
    next = `${t.topic} (${t.id})${state.nextTopicId ? " — مفروض بـ/next" : ""}`;
  } catch (err) {
    next = `— (${err instanceof Error ? err.message : String(err)})`;
  }
  return [
    `الحالة: ${state.paused ? "⏸️ متوقف" : "▶️ شغال"}`,
    `الموضوع الجاي: ${next}`,
    `تعليق متابع بالانتظار: ${state.pendingComment ? `${state.pendingComment.name}: ${state.pendingComment.text}` : "لا"}`,
    ``,
    recent.length ? "آخر الحلقات:" : "لسا ما في حلقات.",
    ...recent.map((h) => `#${h.number} ${h.title} — ${STATUS_AR[h.status]}`),
  ].join("\n");
}

export async function processUpdates(updates: TgUpdate[], stateIn: State, topicsIn: Topic[], deps: PollDeps): Promise<PollResult> {
  const state: State = structuredClone(stateIn);
  const topics: Topic[] = structuredClone(topicsIn);
  const log = deps.log ?? (() => {});
  let processed = 0;
  let ignored = 0;

  const dequeue = (id: string) => {
    state.queue = state.queue.filter((q) => q !== id);
  };
  // The toast is cosmetic, and Telegram rejects answers to presses older than a few minutes
  // (normal with a 15-minute poll). A failure must not abort the run before state is saved.
  const answer = async (id: string, text: string) => {
    try {
      await deps.answerCallbackQuery(id, text);
    } catch (err) {
      log(`answerCallbackQuery failed (ignored): ${err instanceof Error ? err.message : String(err)}`);
    }
  };

  for (const u of updates) {
    state.telegramOffset = Math.max(state.telegramOffset, u.update_id + 1);
    const chat = u.message?.chat.id ?? u.callback_query?.message?.chat.id;
    if (chat === undefined || String(chat) !== deps.allowedChatId) {
      ignored++;
      log(`ignored update ${u.update_id} from chat ${chat ?? "?"}`);
      continue;
    }
    processed++;

    // ----- review buttons -----
    const cq = u.callback_query;
    if (cq) {
      const cb = parseCallback(cq.data);
      const entry: HistoryEntry | undefined = cb ? state.history.find((h) => h.id === cb.episodeId) : undefined;
      if (!cb || !entry) {
        await answer(cq.id, "حلقة مش معروفة");
        continue;
      }
      if (entry.status !== "pending_review") {
        await answer(cq.id, `انعملت قبل: ${STATUS_AR[entry.status]}`);
        continue;
      }
      const msg = cq.message;
      const markCaption = async (suffix: string) => {
        if (msg) await deps.editCaption(msg.chat.id, msg.message_id, `${msg.caption ?? ""}\n\n${suffix}`);
      };

      if (cb.action === "approve") {
        entry.status = "approved";
        dequeue(entry.id);
        await answer(cq.id, "تمت الموافقة ✅");
        await markCaption("✅ تمت الموافقة — حزمة النشر تحت 👇");
        // Publish pack: each piece in its own message so it is easy to copy.
        const ep = await deps.loadEpisode(entry.id);
        if (entry.telegramFileId) await deps.sendVideoById(entry.telegramFileId);
        await deps.sendMessage(ep?.script.title ?? entry.title);
        if (ep) {
          await deps.sendMessage(`${ep.script.social.description}\n\n${sourcesLine(ep)}`);
          await deps.sendMessage(ep.script.social.hashtags.join(" "));
        } else {
          await deps.sendMessage(`⚠️ ما لقيت episodes/${entry.id}/episode.json، فما في وصف وهاشتاقات.`);
        }
      } else if (cb.action === "regen") {
        entry.status = "regenerating";
        dequeue(entry.id);
        const mode = await deps.requestRegen(entry.topicId);
        if (mode === "queued") state.nextTopicId = entry.topicId;
        await answer(cq.id, "رح أولّد من جديد 🔁");
        await markCaption(
          mode === "dispatched"
            ? "🔁 انطلب توليد جديد لنفس الموضوع"
            : `🔁 الموضوع (${entry.topicId}) صار الجاي، شغّل: npm run daily`,
        );
      } else {
        entry.status = "skipped";
        dequeue(entry.id);
        const topic = topics.find((t) => t.id === entry.topicId);
        // Return the topic to the rotation — unless a newer episode has used it since.
        if (topic && topic.lastUsedEpisode === entry.number) topic.lastUsedEpisode = entry.topicPrevLastUsed;
        await answer(cq.id, "تخطيت ❌");
        await markCaption("❌ تخطي — الموضوع رجع للدور");
      }
      continue;
    }

    // ----- commands -----
    const text = u.message?.text;
    if (!text) continue;
    const cmd = parseCommand(text);
    if (!cmd) {
      await deps.sendMessage(HELP_TEXT);
      continue;
    }
    switch (cmd.type) {
      case "comment":
        state.pendingComment = { name: cmd.name, text: cmd.text };
        await deps.sendMessage(`👍 التعليق رح يدخل بالحلقة الجاية:\n${cmd.name}: ${cmd.text}`);
        break;
      case "next": {
        const t = topics.find((x) => x.id === cmd.topicId);
        if (!t) await deps.sendMessage(`ما في موضوع اسمه "${cmd.topicId}"`);
        else if (!t.approved) await deps.sendMessage(`الموضوع "${t.id}" لسا مش موافق عليه (npm run review-topics)`);
        else {
          state.nextTopicId = t.id;
          await deps.sendMessage(`👍 الحلقة الجاية: ${t.topic}`);
        }
        break;
      }
      case "status":
        await deps.sendMessage(statusText(state, topics));
        break;
      case "pause":
        state.paused = true;
        await deps.sendMessage("⏸️ وقّفت التوليد اليومي. /resume للتشغيل");
        break;
      case "resume":
        state.paused = false;
        await deps.sendMessage("▶️ رجع التوليد اليومي");
        break;
      case "help":
        await deps.sendMessage(HELP_TEXT);
        break;
      case "invalid":
        await deps.sendMessage(`${cmd.reason}\n\n${HELP_TEXT}`);
        break;
    }
  }

  return { state, topics, processed, ignored };
}
