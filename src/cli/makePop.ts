// Generates public/sfx/pop.wav: a short, soft synthesized "pop" (no samples, no licensing).
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";

const SAMPLE_RATE = 44100;
const DURATION_SEC = 0.09;
const START_HZ = 950;
const END_HZ = 420;
const PEAK = 0.55;

function synth(): Int16Array {
  const n = Math.round(SAMPLE_RATE * DURATION_SEC);
  const out = new Int16Array(n);
  let phase = 0;
  for (let i = 0; i < n; i++) {
    const t = i / SAMPLE_RATE;
    const k = i / n;
    const freq = START_HZ * Math.pow(END_HZ / START_HZ, k); // exponential pitch drop
    phase += (2 * Math.PI * freq) / SAMPLE_RATE;
    const attack = Math.min(1, t / 0.004);
    const decay = Math.exp(-t * 45);
    out[i] = Math.round(Math.sin(phase) * attack * decay * PEAK * 32767);
  }
  return out;
}

function toWav(samples: Int16Array): Buffer {
  const dataBytes = samples.length * 2;
  const buf = Buffer.alloc(44 + dataBytes);
  buf.write("RIFF", 0, "ascii");
  buf.writeUInt32LE(36 + dataBytes, 4);
  buf.write("WAVE", 8, "ascii");
  buf.write("fmt ", 12, "ascii");
  buf.writeUInt32LE(16, 16); // PCM chunk size
  buf.writeUInt16LE(1, 20); // PCM
  buf.writeUInt16LE(1, 22); // mono
  buf.writeUInt32LE(SAMPLE_RATE, 24);
  buf.writeUInt32LE(SAMPLE_RATE * 2, 28); // byte rate
  buf.writeUInt16LE(2, 32); // block align
  buf.writeUInt16LE(16, 34); // bits per sample
  buf.write("data", 36, "ascii");
  buf.writeUInt32LE(dataBytes, 40);
  for (let i = 0; i < samples.length; i++) buf.writeInt16LE(samples[i]!, 44 + i * 2);
  return buf;
}

async function main() {
  const out = path.resolve("public/sfx/pop.wav");
  await mkdir(path.dirname(out), { recursive: true });
  await writeFile(out, toWav(synth()));
  console.log(`Wrote ${path.relative(process.cwd(), out)}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
