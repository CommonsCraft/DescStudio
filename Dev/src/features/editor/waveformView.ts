// @module: descstudio.features.editor.waveformView
// @purpose: Peak downsampling and interactive zoomed canvas waveform renderer with click-to-seek.
// @depends-on: descstudio.core.types
// @exports: computeWaveformPeaks, renderWaveformCanvas

import type { AdCue, SilenceGap } from "../../core/types";

export function computeWaveformPeaks(samples: Float32Array, buckets: number): Float32Array {
  const safeBuckets = Math.max(1, Math.floor(buckets));
  const peaks = new Float32Array(safeBuckets);
  if (samples.length === 0) {
    return peaks;
  }
  const stride = Math.max(1, Math.floor(samples.length / safeBuckets));
  for (let b = 0; b < safeBuckets; b++) {
    const start = Math.floor((b * samples.length) / safeBuckets);
    const end = Math.min(samples.length, Math.max(start + 1, start + stride));
    let peak = 0;
    for (let i = start; i < end; i++) {
      const abs = Math.abs(samples[i] ?? 0);
      if (abs > peak) {
        peak = abs;
      }
    }
    peaks[b] = Math.min(1, peak);
  }
  return peaks;
}

export function renderWaveformCanvas(
  canvas: HTMLCanvasElement,
  samples: Float32Array | null,
  durationSec: number,
  gaps: readonly SilenceGap[],
  cues: readonly AdCue[],
  playheadSec: number,
  zoomFactor: number
): void {
  const baseWidth = Math.max(640, canvas.parentElement?.clientWidth ?? 880);
  const width = Math.round(baseWidth * Math.max(1, zoomFactor));
  const height = 112;
  if (canvas.width !== width || canvas.height !== height) {
    canvas.width = width;
    canvas.height = height;
  }
  canvas.style.width = `${width}px`;

  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  ctx.fillStyle = "#f4f7f5";
  ctx.fillRect(0, 0, width, height);

  const safeDur = Math.max(0.5, durationSec);
  for (const gap of gaps) {
    const x = (gap.startSec / safeDur) * width;
    const w = Math.max(2, ((gap.endSec - gap.startSec) / safeDur) * width);
    ctx.fillStyle = "rgba(46, 139, 87, 0.16)";
    ctx.fillRect(x, 0, w, height);
  }

  for (const cue of cues) {
    const x = (cue.startSec / safeDur) * width;
    const w = Math.max(3, ((cue.endSec - cue.startSec) / safeDur) * width);
    ctx.fillStyle = "rgba(29, 92, 70, 0.25)";
    ctx.fillRect(x, height - 18, w, 14);
  }

  const midY = Math.floor(height / 2);
  if (samples && samples.length > 0) {
    const buckets = Math.max(64, Math.floor(width / 3));
    const peaks = computeWaveformPeaks(samples, buckets);
    const barStep = width / buckets;
    ctx.fillStyle = "#2b4f41";
    for (let i = 0; i < buckets; i++) {
      const amp = Math.max(2, (peaks[i] ?? 0) * (height * 0.4));
      ctx.fillRect(i * barStep, midY - amp, Math.max(1.5, barStep - 1), amp * 2);
    }
  } else {
    ctx.strokeStyle = "#9ab0a5";
    ctx.beginPath();
    ctx.moveTo(0, midY);
    ctx.lineTo(width, midY);
    ctx.stroke();
  }

  const playX = Math.max(0, Math.min(width - 2, (playheadSec / safeDur) * width));
  ctx.fillStyle = "#b91c1c";
  ctx.fillRect(playX, 0, 2, height);
}
