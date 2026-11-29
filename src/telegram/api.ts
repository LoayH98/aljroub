// Minimal Telegram Bot API client over fetch.
import { readFile } from "node:fs/promises";
import path from "node:path";
import { requireEnv } from "../pipeline/ai/provider.js";

export type InlineKeyboard = { inline_keyboard: Array<Array<{ text: string; callback_data: string }>> };

export type TgChat = { id: number; type: string };
export type TgMessage = {
  message_id: number;
  chat: TgChat;
  from?: { id: number };
  text?: string;
  caption?: string;
  video?: { file_id: string };
};
export type TgCallbackQuery = { id: string; from: { id: number }; data?: string; message?: TgMessage };
export type TgUpdate = { update_id: number; message?: TgMessage; callback_query?: TgCallbackQuery };

const API = "https://api.telegram.org";

function token(): string {
  return requireEnv("TELEGRAM_BOT_TOKEN");
}

export function chatId(): string {
  return requireEnv("TELEGRAM_CHAT_ID");
}

async function parse<T>(res: Response, method: string): Promise<T> {
  const body = (await res.json()) as { ok: boolean; result?: T; description?: string; error_code?: number };
  if (!body.ok) throw new Error(`Telegram ${method} failed (${body.error_code ?? res.status}): ${body.description ?? "unknown error"}`);
  return body.result as T;
}

export async function call<T>(method: string, params: Record<string, unknown> = {}): Promise<T> {
  const res = await fetch(`${API}/bot${token()}/${method}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(params),
  });
  return parse<T>(res, method);
}

export const sendMessage = (text: string, extra: Record<string, unknown> = {}) =>
  call<TgMessage>("sendMessage", { chat_id: chatId(), text, ...extra });

/** Uploads a local video (multipart). */
export async function uploadVideo(
  filePath: string,
  opts: { caption: string; replyMarkup?: InlineKeyboard; width?: number; height?: number; duration?: number },
): Promise<TgMessage> {
  const form = new FormData();
  form.set("chat_id", chatId());
  form.set("caption", opts.caption);
  form.set("supports_streaming", "true");
  if (opts.width) form.set("width", String(opts.width));
  if (opts.height) form.set("height", String(opts.height));
  if (opts.duration) form.set("duration", String(Math.round(opts.duration)));
  if (opts.replyMarkup) form.set("reply_markup", JSON.stringify(opts.replyMarkup));
  form.set("video", new Blob([await readFile(filePath)], { type: "video/mp4" }), path.basename(filePath));
  const res = await fetch(`${API}/bot${token()}/sendVideo`, { method: "POST", body: form });
  return parse<TgMessage>(res, "sendVideo");
}

/** Re-sends an already uploaded video by file_id (no upload). */
export const sendVideoById = (fileId: string, caption?: string) =>
  call<TgMessage>("sendVideo", { chat_id: chatId(), video: fileId, ...(caption ? { caption } : {}) });

export const getUpdates = (offset: number) =>
  call<TgUpdate[]>("getUpdates", { offset, timeout: 0, allowed_updates: ["message", "callback_query"] });

export const answerCallbackQuery = (id: string, text?: string) =>
  call<boolean>("answerCallbackQuery", { callback_query_id: id, ...(text ? { text } : {}) });

export const editCaption = (chat: number | string, messageId: number, caption: string, replyMarkup?: InlineKeyboard) =>
  call<TgMessage>("editMessageCaption", {
    chat_id: chat,
    message_id: messageId,
    caption,
    reply_markup: replyMarkup ?? { inline_keyboard: [] },
  });
