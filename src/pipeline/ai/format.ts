// Human-readable rendering of a script (for review in the terminal / files).
import type { Character, ChatEvent } from "../../remotion/types.js";
import type { EpisodeScript } from "./schema.js";

export function scriptToText(s: EpisodeScript, characters: Character[]): string {
  const name = (id: string) => (id === "viewer" ? "متابع" : (characters.find((c) => c.id === id)?.name ?? id));
  const line = (e: ChatEvent, i: number): string => {
    const reply = e.type === "text" && e.replyTo !== undefined ? ` (رد على #${e.replyTo})` : "";
    switch (e.type) {
      case "text":
        return `#${i} ${name(e.from)}${reply}: ${e.text}`;
      case "forwarded":
        return `#${i} ${name(e.from)} (معاد توجيهها): ${e.text}`;
      case "voice":
        return `#${i} ${name(e.from)} 🎤 ${e.seconds}ث: ${e.caption}`;
      case "sticker":
        return `#${i} ${name(e.from)} (ستيكر): ${e.emoji}`;
      case "image":
        return `#${i} ${name(e.from)} 🖼️ ${e.description}`;
      case "poll":
        return `#${i} ${name(e.from)} 📊 ${e.question} [${e.options.join(" / ")}]`;
      case "deleted":
        return `#${i} ${name(e.from)}: 🚫 رسالة محذوفة`;
      case "reaction":
        return `#${i} ${name(e.from)} تفاعل ${e.emoji} على #${e.target}`;
      case "system":
        return `#${i} ⚙️ ${e.text}`;
    }
  };
  return [
    `العنوان: ${s.title}`,
    ``,
    ...s.before.map((e, i) => line(e, i)),
    `── وقفة: ${s.pause.question}`,
    `   🅰️ ${s.pause.optionA}`,
    `   🅱️ ${s.pause.optionB}`,
    `── الآية + التفسير ──`,
    ...s.after.map((e, i) => line(e, s.before.length + i)),
    `CTA: ${s.cta}`,
    ``,
    `ملخص: ${s.summary}`,
    `وصف: ${s.social.description}`,
    `هاشتاقات: ${s.social.hashtags.join(" ")}`,
  ].join("\n");
}
