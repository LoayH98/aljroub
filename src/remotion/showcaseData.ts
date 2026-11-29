// Sample conversation covering every chat message type (review only). Pure data, safe to import in Node.
import type { ChatEvent } from "./types";

export const showcaseEvents: ChatEvent[] = [
  { type: "system", text: "كرم انضم للمجموعة" },
  { type: "text", from: "sama", text: "مين جاي ع العزومة يوم الجمعة؟ 🙂" },
  { type: "poll", from: "abu_alabd", question: "شو نطبخ للعزومة؟", options: ["مقلوبة", "مسخّن", "منسف"] },
  { type: "reaction", from: "karam", target: 2, emoji: "👍" },
  { type: "voice", from: "ziad", seconds: 7, caption: "معلش مشغول، بحكيكم بعد الشغل" },
  { type: "text", from: "karam", text: "زياد دايماً مشغول 😂", replyTo: 4 },
  { type: "image", from: "um_sami", description: "صورة طبخة من جروب الحارة" },
  { type: "deleted", from: "ziad" },
  { type: "forwarded", from: "um_sami", text: "وصفة سرية لازم تجربوها!!" },
  { type: "sticker", from: "karam", emoji: "😂" },
  { type: "text", from: "viewer", text: "أنا بحب المسخّن أكثر 😋" },
];

export const SHOWCASE_START_SEC = 0.3;
export const SHOWCASE_TAIL_SEC = 1;
