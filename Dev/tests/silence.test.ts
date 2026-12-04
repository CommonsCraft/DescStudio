// @module: descstudio.tests.silence
// @purpose: Unit tests for deterministic silence-gap detection, demo track synthesis, and PCM WAV encoding.
// @depends-on: vitest, descstudio.features.audio.silenceDetector
// @exports: none

import { describe, expect, it } from "vitest";
import {
  buildDemoAudioSamples,
  detectSilenceGaps,
  encodeWavPcm16
} from "../src/features/audio/silenceDetector";

describe("silenceDetector", () => {
  it("detects expected dialogue pauses in the deterministic synthetic demo track", () => {
    const demo = buildDemoAudioSamples(16000);
    const gaps = detectSilenceGaps(demo.samples, demo.sampleRate, {
      thresholdDb: -38,
      minGapSec: 1.5,
      frameMs: 50
    });

    expect(gaps.length).toBeGreaterThanOrEqual(4);
    expect(gaps[0]?.startSec).toBeGreaterThanOrEqual(3.1);
    expect(gaps[0]?.durationSec).toBeGreaterThanOrEqual(3.0);
  });

  it("encodes valid RIFF/WAVE PCM16 bytes matching sample count", () => {
    const samples = new Float32Array([0, 0.5, -0.5, 0]);
    const wav = encodeWavPcm16(samples, 16000);
    expect(wav.length).toBe(44 + samples.length * 2);
    expect(String.fromCharCode(wav[0] ?? 0, wav[1] ?? 0, wav[2] ?? 0, wav[3] ?? 0)).toBe("RIFF");
    expect(String.fromCharCode(wav[8] ?? 0, wav[9] ?? 0, wav[10] ?? 0, wav[11] ?? 0)).toBe("WAVE");
  });
});
