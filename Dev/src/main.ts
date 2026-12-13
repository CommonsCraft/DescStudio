// @module: descstudio.main
// @purpose: Composition root wiring local storage, silence detector, AD stem builder, mic capture, linter, and exporters.
// @depends-on: descstudio.core.storage, descstudio.features.audio.silenceDetector, descstudio.features.audio.stemBuilder, descstudio.features.audio.micRecorder, descstudio.features.cues.linter, descstudio.features.export.vttExport, descstudio.features.tts.localSpeech, descstudio.features.editor.appUi
// @exports: none

import "./styles/main.css";
import { registerOfflineSw } from "./core/pwaRegister";
import { loadSnapshots, restoreSnapshotById, saveSnapshot } from "./core/snapshots";
import { createEmptyProject, loadProjectFromStorage, saveProjectToStorage } from "./core/storage";
import { startCueMicCapture } from "./features/audio/micRecorder";
import {
  buildDemoAudioSamples,
  detectSilenceGaps,
  encodeWavPcm16,
  mixAudioBufferToMono
} from "./features/audio/silenceDetector";
import { buildAdStemSamples } from "./features/audio/stemBuilder";
import { lintProject } from "./features/cues/linter";
import { mountDescStudio } from "./features/editor/appUi";
import {
  buildFfmpegDuckRecipe,
  buildHtmlTrackSnippet,
  exportSrt,
  exportWebVtt,
  parseWebVtt
} from "./features/export/vttExport";
import { speakCue, stopSpeech } from "./features/tts/localSpeech";

const appRoot = document.querySelector<HTMLElement>("#app");
if (appRoot) {
  const storage = typeof window !== "undefined" ? window.localStorage : null;
  const initialProject = loadProjectFromStorage(storage) ?? createEmptyProject();

  mountDescStudio(appRoot, {
    initialProject,
    loadDemoTrack: (thresholdDb, minGapSec) => {
      const demo = buildDemoAudioSamples(16000);
      const gaps = detectSilenceGaps(demo.samples, demo.sampleRate, {
        thresholdDb,
        minGapSec,
        frameMs: 50
      });
      const wavBytes = encodeWavPcm16(demo.samples, demo.sampleRate);
      const wavCopy = new Uint8Array(wavBytes.length);
      wavCopy.set(wavBytes);
      const audioUrl = URL.createObjectURL(new Blob([wavCopy], { type: "audio/wav" }));
      return { ...demo, audioUrl, gaps };
    },
    scanAudioSamples: (samples, sampleRate, thresholdDb, minGapSec) =>
      detectSilenceGaps(samples, sampleRate, { thresholdDb, minGapSec, frameMs: 50 }),
    decodeMediaFile: async (file) => {
      const audioUrl = URL.createObjectURL(file);
      const ctx = new AudioContext();
      try {
        const buffer = await ctx.decodeAudioData(await file.arrayBuffer());
        const samples = mixAudioBufferToMono(buffer);
        return {
          audioUrl,
          durationSec: Math.round(buffer.duration * 100) / 100,
          samples,
          sampleRate: buffer.sampleRate
        };
      } finally {
        await ctx.close();
      }
    },
    lintProject,
    exportWebVtt,
    parseWebVtt,
    exportSrt,
    buildStemWav: (project, recordedClips) => {
      const normalize = project.config.normalizeNarration !== false;
      const stem = buildAdStemSamples(
        project.durationSec,
        project.cues,
        recordedClips,
        16000,
        normalize
      );
      return encodeWavPcm16(stem, 16000);
    },
    startMicCapture: () => startCueMicCapture(16000),
    buildHtmlTrackSnippet,
    buildFfmpegDuckRecipe,
    speakCue,
    stopSpeech,
    onSaveProject: (project) => {
      saveProjectToStorage(storage, project);
    },
    listSnapshots: () => loadSnapshots(storage),
    captureSnapshot: (project, label) => saveSnapshot(storage, project, label),
    restoreSnapshot: (id) => restoreSnapshotById(storage, id)
  });
  registerOfflineSw();
}
