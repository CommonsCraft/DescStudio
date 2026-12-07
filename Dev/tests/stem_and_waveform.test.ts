// @module: descstudio.tests.stem_and_waveform
// @purpose: Unit tests for waveform peak downsampling, AD narration stem PCM mixing, and debounced aria-live status.
// @depends-on: vitest, descstudio.features.editor.waveformView, descstudio.features.audio.stemBuilder, descstudio.features.audio.silenceDetector, descstudio.features.editor.ariaAnnouncer
// @exports: none

import { afterEach, describe, expect, it, vi } from "vitest";
import { encodeWavPcm16 } from "../src/features/audio/silenceDetector";
import { buildAdStemSamples, resampleLinear } from "../src/features/audio/stemBuilder";
import { createDebouncedAnnouncer } from "../src/features/editor/ariaAnnouncer";
import { computeWaveformPeaks } from "../src/features/editor/waveformView";

describe("DescStudio waveform, AD stem WAV builder, and debouncer", () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it("computes normalized waveform peak buckets accurately", () => {
    const samples = new Float32Array([0.1, -0.8, 0.2, 0.4, 0.0, -0.5]);
    const peaks = computeWaveformPeaks(samples, 3);
    expect(peaks).toHaveLength(3);
    expect(peaks[0]).toBeCloseTo(0.8, 3);
    expect(peaks[1]).toBeCloseTo(0.4, 3);
    expect(peaks[2]).toBeCloseTo(0.5, 3);
  });

  it("mixes recorded cue clips and fallback timing markers into a valid PCM16 WAV", () => {
    const recorded = new Map<string, Float32Array>([
      ["cue-1", new Float32Array([0.5, 0.5, -0.5, -0.5])]
    ]);
    const cues = [
      { id: "cue-1", startSec: 1.0, endSec: 3.0, text: "Door opens." },
      { id: "cue-2", startSec: 4.0, endSec: 6.0, text: "Lights brighten." }
    ];
    const stem = buildAdStemSamples(8, cues, recorded, 16000);
    expect(stem.length).toBe(8 * 16000);
    expect(stem[16000]).toBeCloseTo(0.5, 3);
    expect(Math.abs(stem[Math.floor(4.02 * 16000)] ?? 0)).toBeGreaterThan(0.01);

    const wav = encodeWavPcm16(stem, 16000);
    expect(String.fromCharCode(wav[0] ?? 0, wav[1] ?? 0, wav[2] ?? 0, wav[3] ?? 0)).toBe("RIFF");
    expect(String.fromCharCode(wav[8] ?? 0, wav[9] ?? 0, wav[10] ?? 0, wav[11] ?? 0)).toBe("WAVE");

    const resampled = resampleLinear(new Float32Array([0, 1]), 100, 200);
    expect(resampled).toHaveLength(4);
  });

  it("debounces rapid aria-live updates cleanly", () => {
    vi.useFakeTimers();
    const target = { textContent: "" } as unknown as HTMLElement;
    const announcer = createDebouncedAnnouncer(() => target, 300);

    announcer.announceDebounced("Score 90/100");
    announcer.announceDebounced("Score 80/100");
    expect(target.textContent).toBe("");

    vi.advanceTimersByTime(320);
    expect(target.textContent).toBe("Score 80/100");
  });
});
