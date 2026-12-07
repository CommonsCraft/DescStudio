// @module: descstudio.features.audio.stemBuilder
// @purpose: Deterministic AD narration stem mixer combining recorded clips and cue tone markers into PCM audio.
// @depends-on: descstudio.core.types
// @exports: resampleLinear, buildAdStemSamples

import type { AdCue } from "../../core/types";

export function resampleLinear(
  input: Float32Array,
  fromRate: number,
  toRate: number
): Float32Array {
  if (fromRate <= 0 || toRate <= 0 || input.length === 0 || fromRate === toRate) {
    return input;
  }
  const ratio = fromRate / toRate;
  const outLen = Math.max(1, Math.round(input.length / ratio));
  const out = new Float32Array(outLen);
  for (let i = 0; i < outLen; i++) {
    const srcPos = i * ratio;
    const idx0 = Math.floor(srcPos);
    const idx1 = Math.min(input.length - 1, idx0 + 1);
    const frac = srcPos - idx0;
    out[i] = (input[idx0] ?? 0) * (1 - frac) + (input[idx1] ?? 0) * frac;
  }
  return out;
}

function writeMarkerTone(
  out: Float32Array,
  sampleRate: number,
  atSec: number,
  freqHz: number,
  durationSec: number,
  gain: number
): void {
  const startIdx = Math.max(0, Math.floor(atSec * sampleRate));
  const count = Math.floor(durationSec * sampleRate);
  for (let i = 0; i < count && startIdx + i < out.length; i++) {
    const env = Math.sin((Math.PI * i) / Math.max(1, count));
    const sample = gain * env * Math.sin((2 * Math.PI * freqHz * i) / sampleRate);
    out[startIdx + i] = Math.max(-1, Math.min(1, (out[startIdx + i] ?? 0) + sample));
  }
}

export function buildAdStemSamples(
  durationSec: number,
  cues: readonly AdCue[],
  recordedClips: ReadonlyMap<string, Float32Array>,
  sampleRate = 16000
): Float32Array {
  const safeDuration = Math.max(1, durationSec);
  const totalSamples = Math.ceil(safeDuration * sampleRate);
  const out = new Float32Array(totalSamples);

  for (const cue of cues) {
    const clip = recordedClips.get(cue.id);
    if (clip && clip.length > 0) {
      const startIdx = Math.max(0, Math.floor(cue.startSec * sampleRate));
      const windowLimit = Math.max(
        1,
        Math.floor(Math.max(0.25, cue.endSec - cue.startSec) * sampleRate)
      );
      const writeCount = Math.min(clip.length, windowLimit, totalSamples - startIdx);
      for (let i = 0; i < writeCount; i++) {
        out[startIdx + i] = Math.max(-1, Math.min(1, (out[startIdx + i] ?? 0) + (clip[i] ?? 0)));
      }
    } else {
      writeMarkerTone(out, sampleRate, cue.startSec, 660, 0.12, 0.16);
      if (cue.endSec > cue.startSec + 0.25) {
        writeMarkerTone(
          out,
          sampleRate,
          Math.max(cue.startSec + 0.15, cue.endSec - 0.09),
          520,
          0.08,
          0.12
        );
      }
    }
  }
  return out;
}
