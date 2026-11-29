export type AyahRange = { surah: number; from: number; to: number };

/** Parses "49:6" or "94:5-6". */
export function parseRef(ref: string): AyahRange {
  const m = /^(\d{1,3}):(\d{1,3})(?:-(\d{1,3}))?$/.exec(ref.trim());
  if (!m) throw new Error(`Invalid ayah ref: "${ref}"`);
  const surah = Number(m[1]);
  const from = Number(m[2]);
  const to = m[3] === undefined ? from : Number(m[3]);
  if (surah < 1 || surah > 114) throw new Error(`Invalid surah in ref "${ref}"`);
  if (from < 1 || to < from) throw new Error(`Invalid ayah range in ref "${ref}"`);
  return { surah, from, to };
}

export function rangeAyat(r: AyahRange): number[] {
  return Array.from({ length: r.to - r.from + 1 }, (_, i) => r.from + i);
}
