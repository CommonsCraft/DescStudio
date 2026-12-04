// @module: descstudio.features.audio.silenceDetector
// @purpose: Deterministic RMS/dBFS silence-gap detection, synthetic demo waveform synthesis, and PCM WAV encoder.
// @depends-on: descstudio.core.types
// @exports: mixAudioBufferToMono, detectSilenceGaps, buildDemoAudioSamples, encodeWavPcm16

import type { DetectorConfig, SilenceGap } from "../../core/types";

const MIN_RMS = 1e-6;

export function mixAudioBufferToMono(buffer: AudioBuffer): Float32Array {
  const len = buffer.length;
  const chCount = Math.max(1, buffer.numberOfChannels);
  const mono = new Float32Array(len);
  for (let ch = 0; ch < chCount; ch++) {
    const channelData = buffer.getChannelData(ch);
    for (let i = 0; i < len; i++) {
      mono[i] = (mono[i] ?? 0) + (channelData[i] ?? 0) / chCount;
    }
  }
  return mono;
}

export function detectSilenceGaps(
  samples: Float32Array,
  sampleRate: number,
  config: Pick<DetectorConfig, "thresholdDb" | "minGapSec" | "frameMs">
): SilenceGap[] {
  if (samples.length === 0 || sampleRate <= 0) {
    return [];
  }
  const frameLen = Math.max(1, Math.round((sampleRate * config.frameMs) / 1000));
  const gaps: SilenceGap[] = [];
  let inGap = false;
  let gapStartFrame = 0;
  let dbSum = 0;
  let dbCount = 0;

  const totalFrames = Math.floor(samples.length / frameLen);
  for (let f = 0; f < totalFrames; f++) {
    const offset = f * frameLen;
    let sumSq = 0;
    for (let i = 0; i < frameLen; i++) {
      const s = samples[offset + i] ?? 0;
      sumSq += s * s;
    }
    const rms = Math.sqrt(sumSq / frameLen);
    const db = 20 * Math.log10(Math.max(rms, MIN_RMS));
    if (db <= config.thresholdDb) {
      if (!inGap) {
        inGap = true;
        gapStartFrame = f;
        dbSum = 0;
        dbCount = 0;
      }
      dbSum += db;
      dbCount += 1;
    } else if (inGap) {
      const startSec = (gapStartFrame * frameLen) / sampleRate;
      const endSec = (f * frameLen) / sampleRate;
      const durationSec = endSec - startSec;
      if (durationSec >= config.minGapSec) {
        gaps.push({
          id: `gap-${gaps.length + 1}`,
          startSec: Math.round(startSec * 100) / 100,
          endSec: Math.round(endSec * 100) / 100,
          durationSec: Math.round(durationSec * 100) / 100,
          averageDb: Math.round((dbSum / Math.max(1, dbCount)) * 10) / 10
        });
      }
      inGap = false;
    }
  }

  if (inGap) {
    const startSec = (gapStartFrame * frameLen) / sampleRate;
    const endSec = samples.length / sampleRate;
    const durationSec = endSec - startSec;
    if (durationSec >= config.minGapSec) {
      gaps.push({
        id: `gap-${gaps.length + 1}`,
        startSec: Math.round(startSec * 100) / 100,
        endSec: Math.round(endSec * 100) / 100,
        durationSec: Math.round(durationSec * 100) / 100,
        averageDb: Math.round((dbSum / Math.max(1, dbCount)) * 10) / 10
      });
    }
  }

  return gaps;
}

export function buildDemoAudioSamples(sampleRate = 16000): {
  samples: Float32Array;
  sampleRate: number;
  durationSec: number;
} {
  const durationSec = 24;
  const totalSamples = durationSec * sampleRate;
  const samples = new Float32Array(totalSamples);
  const dialogueSegments: Array<[number, number, number]> = [
    [0.4, 3.2, 220],
    [6.8, 9.6, 260],
    [13.4, 15.8, 240],
    [19.2, 21.5, 210]
  ];

  for (const [startSec, endSec, freq] of dialogueSegments) {
    const sIdx = Math.floor(startSec * sampleRate);
    const eIdx = Math.min(totalSamples, Math.floor(endSec * sampleRate));
    for (let i = sIdx; i < eIdx; i++) {
      const t = i / sampleRate;
      const mod = 0.65 + 0.35 * Math.sin(2 * Math.PI * 3.5 * t);
      samples[i] = 0.25 * mod * Math.sin(2 * Math.PI * freq * t);
    }
  }

  return { samples, sampleRate, durationSec };
}

export function encodeWavPcm16(samples: Float32Array, sampleRate: number): Uint8Array {
  const dataBytes = samples.length * 2;
  const buffer = new ArrayBuffer(44 + dataBytes);
  const view = new DataView(buffer);

  const writeAscii = (offset: number, text: string): void => {
    for (let i = 0; i < text.length; i++) {
      view.setUint8(offset + i, text.charCodeAt(i));
    }
  };

  writeAscii(0, "RIFF");
  view.setUint32(4, 36 + dataBytes, true);
  writeAscii(8, "WAVE");
  writeAscii(12, "fmt ");
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  writeAscii(36, "data");
  view.setUint32(40, dataBytes, true);

  for (let i = 0; i < samples.length; i++) {
    const clamped = Math.max(-1, Math.min(1, samples[i] ?? 0));
    view.setInt16(44 + i * 2, Math.round(clamped * 32767), true);
  }

  return new Uint8Array(buffer);
}
