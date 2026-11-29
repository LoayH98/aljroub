// Sends a freshly rendered episode to the review chat with approve / regen / skip buttons.
import type { Episode } from "../pipeline/buildEpisode.js";
import type { Character } from "../remotion/types.js";
import { uploadVideo, type InlineKeyboard } from "./api.js";

export const reviewKeyboard = (episodeId: string): InlineKeyboard => ({
  inline_keyboard: [
    [
      { text: "✅ موافق", callback_data: `approve:${episodeId}` },
      { text: "🔁 أعد التوليد", callback_data: `regen:${episodeId}` },
      { text: "❌ تخطي", callback_data: `skip:${episodeId}` },
    ],
  ],
});

export function reviewCaption(ep: Episode, characters: Character[]): string {
  const mistake = characters.find((c) => c.id === ep.mistakeCharacter)?.name ?? ep.mistakeCharacter;
  const surah = ep.ayat[0]?.surahName ?? "";
  const lines = [
    `🎬 حلقة #${ep.number}: ${ep.script.title}`,
    `الموضوع: ${ep.topic}`,
    `الآية: ${surah} (${ep.ref})`,
    `المدة: ${ep.durationSec.toFixed(0)} ث | تقييم الناقد: ${ep.ai.critique.overall}/10${ep.ai.passed ? "" : " ⚠️ تحت الحد"}`,
    `اللي غلط هالمرة: ${mistake}`,
  ];
  if (ep.viewerComment) lines.push(`فيها تعليق متابع: ${ep.viewerComment.name}`);
  lines.push(`(${ep.id})`);
  return lines.join("\n");
}

/** Uploads the video; returns the file_id to store (for re-sending without re-upload). */
export async function sendForReview(ep: Episode, videoPath: string, characters: Character[]): Promise<string> {
  const msg = await uploadVideo(videoPath, {
    caption: reviewCaption(ep, characters),
    replyMarkup: reviewKeyboard(ep.id),
    width: 1080,
    height: 1920,
    duration: ep.durationSec,
  });
  const fileId = msg.video?.file_id;
  if (!fileId) throw new Error("Telegram accepted the upload but returned no video file_id");
  return fileId;
}
