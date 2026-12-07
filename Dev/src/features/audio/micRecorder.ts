// @module: descstudio.features.audio.micRecorder
// @purpose: Local browser microphone capture returning resampled mono 16 kHz PCM samples without uploads.
// @depends-on: descstudio.features.audio.silenceDetector, descstudio.features.audio.stemBuilder
// @exports: MicSession, startCueMicCapture

import { mixAudioBufferToMono } from "./silenceDetector";
import { resampleLinear } from "./stemBuilder";

export interface MicSession {
  stop: () => Promise<Float32Array>;
}

export async function startCueMicCapture(targetRate = 16000): Promise<MicSession> {
  if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined") {
    throw new Error("Local microphone recording is unavailable in this browser context.");
  }
  const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
  const chunks: BlobPart[] = [];
  const recorder = new MediaRecorder(stream);
  recorder.addEventListener("dataavailable", (e) => {
    if (e.data.size > 0) chunks.push(e.data);
  });
  recorder.start();

  return {
    stop: () =>
      new Promise<Float32Array>((resolve, reject) => {
        recorder.addEventListener("stop", async () => {
          stream.getTracks().forEach((t) => t.stop());
          try {
            const blob = new Blob(chunks, { type: recorder.mimeType || "audio/webm" });
            const ctx = new AudioContext();
            try {
              const decoded = await ctx.decodeAudioData(await blob.arrayBuffer());
              const mono = mixAudioBufferToMono(decoded);
              resolve(resampleLinear(mono, decoded.sampleRate, targetRate));
            } finally {
              await ctx.close();
            }
          } catch (err) {
            reject(err instanceof Error ? err : new Error("Failed to decode microphone clip."));
          }
        });
        recorder.stop();
      })
  };
}
