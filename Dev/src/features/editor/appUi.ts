// @module: descstudio.features.editor.appUi
// @purpose: Interactive Audio Description workbench UI with multi-language tracks, narration normalization, video sync, snapshots, and waveform zoom.
// @depends-on: descstudio.core.types, descstudio.core.storage, descstudio.core.snapshots, descstudio.features.cues.langTracks, descstudio.features.editor.ariaAnnouncer, descstudio.features.editor.videoSync, descstudio.features.editor.waveformView, descstudio.features.editor.timelineView, descstudio.features.editor.cueListView, descstudio.features.editor.template, descstudio.features.editor.ioHandlers, descstudio.features.editor.trackControls
// @exports: AppPorts, mountDescStudio

import type { ProjectSnapshot } from "../../core/snapshots";
import { formatSeconds, sanitizeProject } from "../../core/storage";
import type { AdCue, DescProject, LintIssue, LintSummary, SilenceGap } from "../../core/types";
import type { MicSession } from "../audio/micRecorder";
import {
  buildMultiTrackHtmlSnippet,
  getCuesForLanguage,
  setCueTextForLanguage
} from "../cues/langTracks";
import { createDebouncedAnnouncer } from "./ariaAnnouncer";
import { renderCueCards } from "./cueListView";
import { slugName, wireImportExportControls } from "./ioHandlers";
import { WORKBENCH_SHELL_HTML } from "./template";
import { renderTimelineTrack } from "./timelineView";
import { renderSnapshotDropdown, wireTrackControls } from "./trackControls";
import { createMediaSyncController, isVideoFile } from "./videoSync";
import { renderWaveformCanvas } from "./waveformView";

export interface AppPorts {
  initialProject: DescProject;
  loadDemoTrack: (
    thresholdDb: number,
    minGapSec: number
  ) => {
    audioUrl: string;
    durationSec: number;
    samples: Float32Array;
    sampleRate: number;
    gaps: SilenceGap[];
  };
  scanAudioSamples: (
    samples: Float32Array,
    sampleRate: number,
    thresholdDb: number,
    minGapSec: number
  ) => SilenceGap[];
  decodeMediaFile: (file: File) => Promise<{
    audioUrl: string;
    durationSec: number;
    samples: Float32Array;
    sampleRate: number;
  }>;
  lintProject: (project: DescProject, activeLang?: string) => LintSummary;
  exportWebVtt: (project: DescProject, lang?: string) => string;
  parseWebVtt: (content: string) => AdCue[];
  exportSrt: (project: DescProject, lang?: string) => string;
  buildStemWav: (
    project: DescProject,
    recordedClips: ReadonlyMap<string, Float32Array>
  ) => Uint8Array;
  startMicCapture: () => Promise<MicSession>;
  buildHtmlTrackSnippet: (vttFilename: string) => string;
  buildFfmpegDuckRecipe: (videoFile: string, wavFile: string, duckDb: number) => string;
  speakCue: (text: string) => { ok: boolean; reason: string };
  stopSpeech: () => void;
  onSaveProject: (project: DescProject) => void;
  listSnapshots: () => ProjectSnapshot[];
  captureSnapshot: (project: DescProject, label?: string) => ProjectSnapshot[];
  restoreSnapshot: (id: string) => DescProject | null;
}

export function mountDescStudio(root: HTMLElement, ports: AppPorts): void {
  let project: DescProject = sanitizeProject(structuredClone(ports.initialProject));
  let activeLang = project.language ?? "en";
  let loadedAudio: { samples: Float32Array; sampleRate: number } | null = null;
  let activeBlobUrl: string | null = null;
  let zoomFactor = 1;
  let recordingState: { cueId: string; session: MicSession } | null = null;
  const recordedClips = new Map<string, Float32Array>();

  root.innerHTML = WORKBENCH_SHELL_HTML;
  const el = <T extends HTMLElement>(id: string): T => root.querySelector<T>(`#${id}`)!;

  const titleInput = el<HTMLInputElement>("input-title");
  const mediaInput = el<HTMLInputElement>("input-media");
  const thresholdInput = el<HTMLInputElement>("input-threshold");
  const minGapInput = el<HTMLInputElement>("input-mingap");
  const mediaMeta = el<HTMLElement>("media-meta");
  const timelineBox = el<HTMLElement>("timeline-container");
  const cuesBox = el<HTMLElement>("cues-container");
  const waveformCanvas = el<HTMLCanvasElement>("waveform-canvas");
  const trackSnippetEl = el<HTMLElement>("html-track-snippet");
  const ffmpegEl = el<HTMLElement>("ffmpeg-recipe");
  const snapshotSelect = el<HTMLSelectElement>("select-snapshot");

  const announcer = createDebouncedAnnouncer(() => root.querySelector<HTMLElement>("#status-line"));
  const setStatus = (msg: string, debounced = false): void => {
    if (debounced) announcer.announceDebounced(msg);
    else announcer.announceImmediate(msg);
  };

  const drawWaveform = (): void => {
    renderWaveformCanvas(
      waveformCanvas,
      loadedAudio?.samples ?? null,
      project.durationSec,
      project.gaps,
      project.cues,
      mediaSync.getCurrentTime(),
      zoomFactor
    );
  };

  const mediaSync = createMediaSyncController(
    el<HTMLAudioElement>("audio-player"),
    el<HTMLVideoElement>("video-preview"),
    el("video-preview-wrap"),
    el("video-timecode"),
    drawWaveform
  );

  const recordBackup = (label: string): void => {
    renderSnapshotDropdown(snapshotSelect, ports.captureSnapshot(project, label));
  };

  const refreshMetricsAndCode = (summary: LintSummary, announce = false): void => {
    el("metric-score").textContent = `${summary.score}/100`;
    el("metric-gaps").textContent = String(summary.gapCount);
    el("metric-cues").textContent = String(summary.cueCount);
    const totalWarnings = summary.errorCount + summary.warnCount;
    el("metric-warnings").textContent = String(totalWarnings);
    const base = slugName(project.title);
    trackSnippetEl.textContent = buildMultiTrackHtmlSnippet(base, project);
    ffmpegEl.textContent = ports.buildFfmpegDuckRecipe(
      project.mediaName || "input.mp4",
      `${base}_ad_stem.wav`,
      -10
    );
    if (announce) setStatus(`Score ${summary.score}/100 with ${totalWarnings} warning(s).`, true);
  };

  const renderAll = (): void => {
    titleInput.value = project.title;
    thresholdInput.value = String(project.config.thresholdDb);
    minGapInput.value = String(project.config.minGapSec);
    mediaMeta.textContent = `${project.mediaName} (${formatSeconds(project.durationSec)})`;

    const summary = ports.lintProject(project, activeLang);
    refreshMetricsAndCode(summary, false);
    drawWaveform();

    const issuesByCue = new Map<string, LintIssue[]>();
    for (const issue of summary.issues) {
      if (!issue.cueId) continue;
      const list = issuesByCue.get(issue.cueId) ?? [];
      list.push(issue);
      issuesByCue.set(issue.cueId, list);
    }

    const localizedCues = getCuesForLanguage(project, activeLang);
    renderTimelineTrack(timelineBox, project.durationSec, project.gaps, localizedCues, {
      onAddAtGap: (gap) => addCueFromGap(gap),
      onFocusCue: (cueId) => {
        const card = root.querySelector<HTMLElement>(`#card-${cueId}`);
        card?.scrollIntoView({ behavior: "smooth", block: "center" });
        card?.querySelector<HTMLTextAreaElement>("textarea")?.focus();
      }
    });

    const recordedIds = new Set(recordedClips.keys());
    renderCueCards(cuesBox, localizedCues, {
      speechWpm: project.config.speechWpm,
      issuesByCue,
      recordedCueIds: recordedIds,
      recordingCueId: recordingState?.cueId ?? null,
      onUpdateCue: (cueId, patch) => {
        if (patch.text !== undefined) {
          setCueTextForLanguage(project, activeLang, cueId, patch.text);
        }
        if (patch.startSec !== undefined || patch.endSec !== undefined) {
          project.cues = project.cues.map((c) =>
            c.id === cueId
              ? {
                  ...c,
                  startSec: patch.startSec ?? c.startSec,
                  endSec: patch.endSec ?? c.endSec
                }
              : c
          );
        }
        ports.onSaveProject(project);
        refreshMetricsAndCode(ports.lintProject(project, activeLang), true);
        drawWaveform();
        if (patch.startSec !== undefined || patch.endSec !== undefined) renderAll();
      },
      onSpeakCue: (cue) => setStatus(ports.speakCue(cue.text).reason),
      onRecordCue: (cue) => void handleMicToggle(cue),
      onSeekCue: (cue) => seekTo(cue.startSec),
      onDeleteCue: (cueId) => {
        project.cues = project.cues.filter((c) => c.id !== cueId);
        for (const alt of project.altTracks ?? []) delete alt.textByCueId[cueId];
        recordedClips.delete(cueId);
        ports.onSaveProject(project);
        recordBackup("Cue removed");
        renderAll();
        setStatus(`Removed ${cueId}.`);
      }
    });
  };

  async function handleMicToggle(cue: AdCue): Promise<void> {
    if (recordingState && recordingState.cueId === cue.id) {
      try {
        const pcm = await recordingState.session.stop();
        recordedClips.set(cue.id, pcm);
        setStatus(`Recorded ${(pcm.length / 16000).toFixed(1)}s local mic clip for ${cue.id}.`);
      } catch (err) {
        setStatus(err instanceof Error ? err.message : "Could not capture microphone audio.");
      } finally {
        recordingState = null;
        renderAll();
      }
      return;
    }
    if (recordingState) {
      setStatus(`Stop recording ${recordingState.cueId} first.`);
      return;
    }
    try {
      const session = await ports.startMicCapture();
      recordingState = { cueId: cue.id, session };
      setStatus(`Recording local mic for ${cue.id} (stays in memory only)...`);
      renderAll();
    } catch (err) {
      setStatus(err instanceof Error ? err.message : "Microphone recording unavailable.");
    }
  }

  function seekTo(sec: number): void {
    const clamped = mediaSync.seek(sec, project.durationSec);
    setStatus(`Playhead at ${formatSeconds(clamped)}.`, true);
  }

  const addCueFromGap = (gap?: SilenceGap): void => {
    const idx = project.cues.length + 1;
    const startSec = gap ? gap.startSec : Math.min(project.durationSec, idx * 2);
    const endSec = gap ? gap.endSec : Math.round((startSec + 2.0) * 100) / 100;
    const newCue: AdCue = {
      id: `cue-${Date.now().toString(36)}-${idx}`,
      startSec,
      endSec,
      text: ""
    };
    if (gap) newCue.matchedGapId = gap.id;
    project.cues.push(newCue);
    project.cues.sort((a, b) => a.startSec - b.startSec);
    ports.onSaveProject(project);
    recordBackup("Cue added");
    renderAll();
    setStatus(`Added AD cue at ${formatSeconds(startSec)}-${formatSeconds(endSec)}.`);
  };

  const setMediaSource = (url: string, videoMode: boolean): void => {
    if (activeBlobUrl) URL.revokeObjectURL(activeBlobUrl);
    activeBlobUrl = url;
    mediaSync.setSource(url, videoMode);
  };

  const setZoom = (next: number, btnId: string): void => {
    zoomFactor = next;
    ["btn-zoom-1x", "btn-zoom-2x", "btn-zoom-4x"].forEach((id) => {
      el(id).classList.toggle("is-active-zoom", id === btnId);
    });
    drawWaveform();
    setStatus(`Waveform zoom ${next}x.`);
  };

  el("btn-zoom-1x").addEventListener("click", () => setZoom(1, "btn-zoom-1x"));
  el("btn-zoom-2x").addEventListener("click", () => setZoom(2, "btn-zoom-2x"));
  el("btn-zoom-4x").addEventListener("click", () => setZoom(4, "btn-zoom-4x"));
  waveformCanvas.addEventListener("click", (e) => {
    const rect = waveformCanvas.getBoundingClientRect();
    const frac = Math.max(0, Math.min(1, (e.clientX - rect.left) / Math.max(1, rect.width)));
    seekTo(frac * project.durationSec);
  });

  el("btn-load-demo").addEventListener("click", () => {
    const demo = ports.loadDemoTrack(project.config.thresholdDb, project.config.minGapSec);
    loadedAudio = { samples: demo.samples, sampleRate: demo.sampleRate };
    project.mediaName = "demo_workbench_dialogue.wav";
    project.durationSec = demo.durationSec;
    project.gaps = demo.gaps;
    setMediaSource(demo.audioUrl, false);
    ports.onSaveProject(project);
    recordBackup("Demo loaded");
    renderAll();
    setStatus(`Loaded synthetic demo track and found ${demo.gaps.length} silence gaps.`);
  });

  el("btn-rescan").addEventListener("click", () => {
    if (!loadedAudio) return setStatus("Load a local audio/video file or the demo track first.");
    project.gaps = ports.scanAudioSamples(
      loadedAudio.samples,
      loadedAudio.sampleRate,
      project.config.thresholdDb,
      project.config.minGapSec
    );
    ports.onSaveProject(project);
    renderAll();
    setStatus(`Re-scanned audio: ${project.gaps.length} silence gaps detected.`);
  });

  el("btn-add-cue").addEventListener("click", () => {
    const unusedGap = project.gaps.find((g) => !project.cues.some((c) => c.matchedGapId === g.id));
    addCueFromGap(unusedGap);
  });

  el("btn-stop-tts").addEventListener("click", () => {
    ports.stopSpeech();
    setStatus("Stopped local speech preview.");
  });

  titleInput.addEventListener("input", () => {
    project.title = titleInput.value;
    ports.onSaveProject(project);
    refreshMetricsAndCode(ports.lintProject(project, activeLang), true);
  });

  thresholdInput.addEventListener("change", () => {
    const val = Number(thresholdInput.value);
    if (Number.isFinite(val)) {
      project.config.thresholdDb = Math.max(-80, Math.min(-10, val));
      ports.onSaveProject(project);
    }
  });

  minGapInput.addEventListener("change", () => {
    const val = Number(minGapInput.value);
    if (Number.isFinite(val)) {
      project.config.minGapSec = Math.max(0.4, Math.min(30, val));
      ports.onSaveProject(project);
    }
  });

  mediaInput.addEventListener("change", async () => {
    const file = mediaInput.files?.[0];
    if (!file) return;
    setStatus(`Decoding ${file.name} locally in browser...`);
    try {
      const decoded = await ports.decodeMediaFile(file);
      loadedAudio = { samples: decoded.samples, sampleRate: decoded.sampleRate };
      project.mediaName = file.name;
      project.durationSec = decoded.durationSec;
      project.gaps = ports.scanAudioSamples(
        decoded.samples,
        decoded.sampleRate,
        project.config.thresholdDb,
        project.config.minGapSec
      );
      setMediaSource(decoded.audioUrl, isVideoFile(file));
      ports.onSaveProject(project);
      recordBackup("Media loaded");
      renderAll();
      setStatus(
        `Scanned ${file.name} (${isVideoFile(file) ? "video frame sync active" : "audio"}): ${project.gaps.length} gaps.`
      );
    } catch {
      setStatus(
        `Could not decode audio from ${file.name}; check browser codec support or convert to WAV/MP3.`
      );
    }
  });

  document.addEventListener("keydown", (e) => {
    const tag = document.activeElement?.tagName;
    if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
    const step = e.shiftKey ? 0.25 : 1.0;
    if (e.key === "j" || e.key === "J") {
      e.preventDefault();
      seekTo(mediaSync.getCurrentTime() - step);
    } else if (e.key === "l" || e.key === "L") {
      e.preventDefault();
      seekTo(mediaSync.getCurrentTime() + step);
    } else if (e.key === "k" || e.key === "K") {
      e.preventDefault();
      void mediaSync
        .togglePlay()
        .then((res) => {
          if (res === "empty") setStatus("Load audio or video before playing.");
        })
        .catch(() => setStatus("Load audio or video before playing."));
    }
  });

  const trackCtrl = wireTrackControls(
    el,
    {
      getProject: () => project,
      setProject: (next) => {
        project = next;
      },
      getActiveLang: () => activeLang,
      setActiveLang: (lang) => {
        activeLang = lang;
      },
      onChanged: () => renderAll(),
      setStatus: (msg) => setStatus(msg)
    },
    ports
  );

  wireImportExportControls(
    el,
    () => project,
    () => activeLang,
    {
      ...ports,
      buildStemWav: (proj) => ports.buildStemWav(proj, recordedClips)
    },
    () => {
      trackCtrl.refreshSelectors();
      recordBackup("Imported file");
      renderAll();
    },
    (msg) => setStatus(msg)
  );
  renderAll();
}
