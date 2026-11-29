import { describe, expect, it } from "vitest";
import type { Episode } from "../pipeline/buildEpisode";
import { initialState, type State } from "../pipeline/state";
import type { Topic } from "../pipeline/topics";
import type { TgUpdate } from "./api";
import { parseCallback, parseCommand, sanitizeComment } from "./commands";
import { processUpdates, type PollDeps } from "./poll";

describe("parseCommand", () => {
  it("parses /comment with name and text", () => {
    expect(parseCommand("/comment أحمد: أنا كمان صار معي هيك")).toEqual({ type: "comment", name: "أحمد", text: "أنا كمان صار معي هيك" });
    expect(parseCommand("/comment@my_bot سارة： تمام")).toEqual({ type: "comment", name: "سارة", text: "تمام" });
  });
  it("rejects malformed /comment", () => {
    expect(parseCommand("/comment بدون نقطتين")?.type).toBe("invalid");
    expect(parseCommand("/comment :")?.type).toBe("invalid");
  });
  it("parses /next, /status, /pause, /resume, /help", () => {
    expect(parseCommand("/next verify-news")).toEqual({ type: "next", topicId: "verify-news" });
    expect(parseCommand("/next")?.type).toBe("invalid");
    expect(parseCommand("/status")).toEqual({ type: "status" });
    expect(parseCommand("/PAUSE")).toEqual({ type: "pause" });
    expect(parseCommand("/resume")).toEqual({ type: "resume" });
    expect(parseCommand("/start")).toEqual({ type: "help" });
    expect(parseCommand("/whatever")?.type).toBe("invalid");
    expect(parseCommand("مرحبا")).toBeNull();
  });
});

describe("sanitizeComment", () => {
  it("strips links, control/bidi characters and caps at 90", () => {
    expect(sanitizeComment("شوف https://evil.example هون")).toBe("شوف هون");
    expect(sanitizeComment("أ‮ب\u0007ج")).toBe("أ ب ج");
    expect([...sanitizeComment("ا".repeat(200))].length).toBe(90);
  });
});

describe("parseCallback", () => {
  it("parses review buttons and rejects anything else", () => {
    expect(parseCallback("approve:ep-001-verify-news")).toEqual({ action: "approve", episodeId: "ep-001-verify-news" });
    expect(parseCallback("regen:ep-002-x")?.action).toBe("regen");
    expect(parseCallback("delete:ep-1")).toBeNull();
    expect(parseCallback(undefined)).toBeNull();
  });
});

// ---------- processUpdates ----------

const CHAT = 111;
const topic = (id: string, approved = true, lastUsedEpisode: number | null = null): Topic => ({
  id, topic: `موضوع ${id}`, ref: "49:6", situations: [], approved, lastUsedEpisode,
});

function setup(extra: Partial<State> = {}) {
  const state: State = {
    ...initialState(),
    episodeCounter: 1,
    queue: ["ep-001-a"],
    history: [{
      id: "ep-001-a", number: 1, topicId: "a", ref: "49:6", title: "عنوان", summary: "", mistakeCharacter: "karam",
      themeId: "zaytoun", status: "pending_review", createdAt: "", telegramFileId: "FILE1", topicPrevLastUsed: null,
    }],
    ...extra,
  };
  const topics = [topic("a", true, 1), topic("b"), topic("c", false)];
  const sent: string[] = [];
  const videos: string[] = [];
  const answers: string[] = [];
  const captions: string[] = [];
  const regens: string[] = [];
  const deps: PollDeps = {
    allowedChatId: String(CHAT),
    sendMessage: async (t) => void sent.push(t),
    sendVideoById: async (f) => void videos.push(f),
    answerCallbackQuery: async (_id, t) => void answers.push(t ?? ""),
    editCaption: async (_c, _m, cap) => void captions.push(cap),
    loadEpisode: async () =>
      ({ script: { title: "عنوان", social: { description: "وصف", hashtags: ["#أ", "#ب"] } }, reciterName: "سعد الغامدي" }) as unknown as Episode,
    requestRegen: async (t) => (regens.push(t), "queued"),
  };
  return { state, topics, deps, sent, videos, answers, captions, regens };
}

const msg = (update_id: number, text: string, chat = CHAT): TgUpdate => ({
  update_id, message: { message_id: update_id, chat: { id: chat, type: "private" }, text },
});
const press = (update_id: number, data: string, chat = CHAT): TgUpdate => ({
  update_id,
  callback_query: { id: `cq${update_id}`, from: { id: chat }, data, message: { message_id: 50, chat: { id: chat, type: "private" }, caption: "🎬 حلقة" } },
});

describe("processUpdates", () => {
  it("ignores updates from any other chat but still advances the offset", async () => {
    const s = setup();
    const r = await processUpdates([msg(10, "/pause", 999), press(11, "approve:ep-001-a", 999)], s.state, s.topics, s.deps);
    expect(r.ignored).toBe(2);
    expect(r.state.paused).toBe(false);
    expect(r.state.history[0]!.status).toBe("pending_review");
    expect(r.state.telegramOffset).toBe(12);
    expect(s.sent).toEqual([]);
  });

  it("approve: marks approved, dequeues, sends the publish pack with sources", async () => {
    const s = setup();
    const r = await processUpdates([press(5, "approve:ep-001-a")], s.state, s.topics, s.deps);
    expect(r.state.history[0]!.status).toBe("approved");
    expect(r.state.queue).toEqual([]);
    expect(s.videos).toEqual(["FILE1"]);
    expect(s.sent[0]).toBe("عنوان");
    expect(s.sent[1]).toContain("وصف");
    expect(s.sent[1]).toContain("سعد الغامدي");
    expect(s.sent[2]).toBe("#أ #ب");
    expect(s.captions[0]).toContain("✅");
  });

  it("does not act twice on the same episode", async () => {
    const s = setup();
    const r1 = await processUpdates([press(5, "approve:ep-001-a")], s.state, s.topics, s.deps);
    const r2 = await processUpdates([press(6, "skip:ep-001-a")], r1.state, r1.topics, s.deps);
    expect(r2.state.history[0]!.status).toBe("approved");
    expect(s.answers.at(-1)).toContain("انعملت قبل");
  });

  it("an expired button press (answerCallbackQuery throws) still applies the action", async () => {
    const s = setup();
    s.deps.answerCallbackQuery = async () => {
      throw new Error("Telegram answerCallbackQuery failed (400): query is too old");
    };
    const r = await processUpdates([press(5, "approve:ep-001-a")], s.state, s.topics, s.deps);
    expect(r.state.history[0]!.status).toBe("approved");
    expect(r.state.telegramOffset).toBe(6);
    expect(s.videos).toEqual(["FILE1"]);
  });

  it("regen (local): queues the same topic as next", async () => {
    const s = setup();
    const r = await processUpdates([press(5, "regen:ep-001-a")], s.state, s.topics, s.deps);
    expect(r.state.history[0]!.status).toBe("regenerating");
    expect(s.regens).toEqual(["a"]);
    expect(r.state.nextTopicId).toBe("a");
  });

  it("skip: returns the topic to the rotation", async () => {
    const s = setup();
    const r = await processUpdates([press(5, "skip:ep-001-a")], s.state, s.topics, s.deps);
    expect(r.state.history[0]!.status).toBe("skipped");
    expect(r.topics.find((t) => t.id === "a")!.lastUsedEpisode).toBeNull();
  });

  it("commands: comment, next (approved only), pause/resume, status", async () => {
    const s = setup();
    const r = await processUpdates(
      [msg(1, "/comment أحمد: أنا كمان"), msg(2, "/next c"), msg(3, "/next b"), msg(4, "/pause"), msg(5, "/status")],
      s.state, s.topics, s.deps,
    );
    expect(r.state.pendingComment).toEqual({ name: "أحمد", text: "أنا كمان" });
    expect(r.state.nextTopicId).toBe("b");
    expect(s.sent[1]).toContain("مش موافق");
    expect(r.state.paused).toBe(true);
    expect(s.sent.at(-1)).toContain("متوقف");
    expect(s.sent.at(-1)).toContain("موضوع b");
  });
});
