import { ALL_FORMATS, FilePathSource, Input } from "mediabunny";

export async function getAudioDurationSec(filePath: string): Promise<number> {
  const input = new Input({ formats: ALL_FORMATS, source: new FilePathSource(filePath) });
  try {
    return await input.computeDuration();
  } finally {
    input.dispose();
  }
}

export async function downloadFile(url: string): Promise<Buffer> {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`GET ${url} -> HTTP ${res.status}`);
  return Buffer.from(await res.arrayBuffer());
}
