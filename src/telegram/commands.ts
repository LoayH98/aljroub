// Pure parsing for bot commands and review-button callbacks.

export const COMMENT_MAX_CHARS = 90;

export type Command =
  | { type: "comment"; name: string; text: string }
  | { type: "next"; topicId: string }
  | { type: "status" }
  | { type: "pause" }
  | { type: "resume" }
  | { type: "help" }
  | { type: "invalid"; reason: string };

export type ReviewAction = "approve" | "regen" | "skip";
export type Callback = { action: ReviewAction; episodeId: string };

/** Removes control/invisible characters and links, collapses whitespace, caps the length. */
export function sanitizeComment(s: string, max = COMMENT_MAX_CHARS): string {
  const cleaned = s
    .replace(/[\u0000-\u001F\u007F​-‏‪-‮⁦-⁩﻿]/g, " ")
    .replace(/https?:\/\/\S+|www\.\S+/gi, "")
    .replace(/[<>]/g, "")
    .replace(/\s+/g, " ")
    .trim();
  return [...cleaned].slice(0, max).join("").trim();
}

export function parseCommand(input: string): Command | null {
  const m = /^\/([a-z]+)(?:@\S+)?(?:\s+([\s\S]*))?$/i.exec(input.trim());
  if (!m) return null;
  const name = m[1]!.toLowerCase();
  const arg = (m[2] ?? "").trim();

  switch (name) {
    case "comment": {
      // "/comment الاسم: النص" — accepts ":" or "：".
      const parts = /^([^:：]+)[:：]([\s\S]+)$/.exec(arg);
      if (!parts) return { type: "invalid", reason: "الصيغة: /comment الاسم: النص" };
      const who = sanitizeComment(parts[1]!, 30);
      const text = sanitizeComment(parts[2]!);
      if (!who || !text) return { type: "invalid", reason: "الاسم والنص لازم يكونوا مش فاضيين" };
      return { type: "comment", name: who, text };
    }
    case "next":
      if (!/^[a-z0-9-]+$/i.test(arg)) return { type: "invalid", reason: "الصيغة: /next <topicId>" };
      return { type: "next", topicId: arg };
    case "status":
      return { type: "status" };
    case "pause":
      return { type: "pause" };
    case "resume":
      return { type: "resume" };
    case "start":
    case "help":
      return { type: "help" };
    default:
      return { type: "invalid", reason: `أمر مش معروف: /${name}` };
  }
}

export function parseCallback(data: string | undefined): Callback | null {
  const m = /^(approve|regen|skip):([a-z0-9-]+)$/.exec(data ?? "");
  return m ? { action: m[1] as ReviewAction, episodeId: m[2]! } : null;
}

export const HELP_TEXT = [
  "أوامر البوت:",
  "/comment الاسم: النص — تعليق متابع بيدخل بالحلقة الجاية",
  "/next <topicId> — فرض موضوع الحلقة الجاية",
  "/status — آخر الحلقات وحالتها والموضوع الجاي",
  "/pause و /resume — إيقاف وتشغيل التوليد اليومي",
].join("\n");
