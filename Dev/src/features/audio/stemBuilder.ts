// @module: descstudio.features.audio.stemBuilder
// @purpose: Deterministic AD narration loudness normalizer and stem mixer combining recorded clips and cue tone markers into PCM audio.
// @depends-on: descstudio.core.types
// @exports: resampleLinear, computeActiveRmsDbfs, normalizeNarrationClip, buildAdStemSamples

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

export function computeActiveRmsDbfs(samples: Float32Array): number {
  let sumSq = 0;
  let activeCount = 0;
  for (let i = 0; i < samples.length; i++) {
    const s = samples[i] ?? 0;
    if (Math.abs(s) > 0.002) {
      sumSq += s * s;
      activeCount += 1;
    }
  }
  if (activeCount === 0) {
    return -96;
  }
  const rms = Math.sqrt(sumSq / activeCount);
  return 20 * Math.log10(Math.max(1e-6, rms));
}

export function normalizeNarrationClip(
  samples: Float32Array,
  targetRmsDb = -16,
  peakCeiling = 0.92
): Float32Array {
  if (samples.length === 0) {
    return samples;
  }
  const activeDb = computeActiveRmsDbfs(samples);
  if (activeDb <= -72) {
    return new Float32Array(samples);
  }
  const desiredGainDb = Math.max(-12, Math.min(18, targetRmsDb - activeDb));
  let gain = Math.pow(10, desiredGainDb / 20);
  let maxPeak = 0;
  for (let i = 0; i < samples.length; i++) {
    const abs = Math.abs(samples[i] ?? 0);
    if (abs > maxPeak) maxPeak = abs;
  }
  if (maxPeak * gain > peakCeiling && maxPeak > 0) {
    gain = peakCeiling / maxPeak;
  }
  const out = new Float32Array(samples.length);
  for (let i = 0; i < samples.length; i++) {
    out[i] = Math.max(-1, Math.min(1, (samples[i] ?? 0) * gain));
  }
  return out;
}

export function buildAdStemSamples(
  durationSec: number,
  cues: readonly AdCue[],
  recordedClips: ReadonlyMap<string, Float32Array>,
  sampleRate = 16000,
  normalizeNarration = false
): Float32Array {
  const safeDuration = Math.max(1, durationSec);
  const totalSamples = Math.ceil(safeDuration * sampleRate);
  const out = new Float32Array(totalSamples);

  for (const cue of cues) {
    const rawClip = recordedClips.get(cue.id);
    const clip = rawClip && normalizeNarration ? normalizeNarrationClip(rawClip) : rawClip;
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
