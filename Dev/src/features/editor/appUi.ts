// @module: descstudio.features.editor.appUi
// @purpose: Interactive Audio Description workbench UI mounting media loading, timeline, cue editor, and exporters.
// @depends-on: descstudio.core.types, descstudio.core.storage, descstudio.features.editor.timelineView, descstudio.features.editor.cueListView, descstudio.features.editor.template, descstudio.features.editor.ioHandlers
// @exports: AppPorts, mountDescStudio

import { formatSeconds } from "../../core/storage";
import type { AdCue, DescProject, LintIssue, LintSummary, SilenceGap } from "../../core/types";
import { renderCueCards } from "./cueListView";
import { slugName, wireImportExportControls } from "./ioHandlers";
import { WORKBENCH_SHELL_HTML } from "./template";
import { renderTimelineTrack } from "./timelineView";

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
  lintProject: (project: DescProject) => LintSummary;
  exportWebVtt: (project: DescProject) => string;
  parseWebVtt: (content: string) => AdCue[];
  exportSrt: (project: DescProject) => string;
  buildHtmlTrackSnippet: (vttFilename: string) => string;
  buildFfmpegDuckRecipe: (videoFile: string, wavFile: string, duckDb: number) => string;
  speakCue: (text: string) => { ok: boolean; reason: string };
  stopSpeech: () => void;
  onSaveProject: (project: DescProject) => void;
}

export function mountDescStudio(root: HTMLElement, ports: AppPorts): void {
  let project: DescProject = structuredClone(ports.initialProject);
  let loadedAudio: { samples: Float32Array; sampleRate: number } | null = null;
  let activeBlobUrl: string | null = null;

  root.innerHTML = WORKBENCH_SHELL_HTML;

  const el = <T extends HTMLElement>(id: string): T => {
    const node = root.querySelector<T>(`#${id}`);
    if (!node) throw new Error(`Missing element #${id}`);
    return node;
  };

  const titleInput = el<HTMLInputElement>("input-title");
  const mediaInput = el<HTMLInputElement>("input-media");
  const thresholdInput = el<HTMLInputElement>("input-threshold");
  const minGapInput = el<HTMLInputElement>("input-mingap");
  const audioEl = el<HTMLAudioElement>("audio-player");
  const mediaMeta = el<HTMLElement>("media-meta");
  const statusEl = el<HTMLElement>("status-line");
  const timelineBox = el<HTMLElement>("timeline-container");
  const cuesBox = el<HTMLElement>("cues-container");
  const trackSnippetEl = el<HTMLElement>("html-track-snippet");
  const ffmpegEl = el<HTMLElement>("ffmpeg-recipe");

  const setStatus = (msg: string): void => {
    statusEl.textContent = msg;
  };

  const refreshMetricsAndCode = (summary: LintSummary): void => {
    el("metric-score").textContent = `${summary.score}/100`;
    el("metric-gaps").textContent = String(summary.gapCount);
    el("metric-cues").textContent = String(summary.cueCount);
    el("metric-warnings").textContent = String(summary.errorCount + summary.warnCount);
    const base = slugName(project.title);
    trackSnippetEl.textContent = ports.buildHtmlTrackSnippet(`${base}.vtt`);
    ffmpegEl.textContent = ports.buildFfmpegDuckRecipe(
      project.mediaName || "input.mp4",
      `${base}_ad.wav`,
      -10
    );
  };

  const renderAll = (): void => {
    titleInput.value = project.title;
    thresholdInput.value = String(project.config.thresholdDb);
    minGapInput.value = String(project.config.minGapSec);
    mediaMeta.textContent = `${project.mediaName} (${formatSeconds(project.durationSec)})`;

    const summary = ports.lintProject(project);
    refreshMetricsAndCode(summary);

    const issuesByCue = new Map<string, LintIssue[]>();
    for (const issue of summary.issues) {
      if (!issue.cueId) continue;
      const list = issuesByCue.get(issue.cueId) ?? [];
      list.push(issue);
      issuesByCue.set(issue.cueId, list);
    }

    renderTimelineTrack(timelineBox, project.durationSec, project.gaps, project.cues, {
      onAddAtGap: (gap) => addCueFromGap(gap),
      onFocusCue: (cueId) => {
        const card = root.querySelector<HTMLElement>(`#card-${cueId}`);
        card?.scrollIntoView({ behavior: "smooth", block: "center" });
        card?.querySelector<HTMLTextAreaElement>("textarea")?.focus();
      }
    });

    renderCueCards(cuesBox, project.cues, {
      speechWpm: project.config.speechWpm,
      issuesByCue,
      onUpdateCue: (cueId, patch) => {
        project.cues = project.cues.map((c) => (c.id === cueId ? { ...c, ...patch } : c));
        ports.onSaveProject(project);
        refreshMetricsAndCode(ports.lintProject(project));
        if (patch.startSec !== undefined || patch.endSec !== undefined) {
          renderAll();
        } else {
          const card = root.querySelector<HTMLElement>(`#card-${cueId}`);
          const active = document.activeElement;
          if (!card || !active || !card.contains(active)) renderAll();
        }
      },
      onSpeakCue: (cue) => setStatus(ports.speakCue(cue.text).reason),
      onSeekCue: (cue) => {
        audioEl.currentTime = cue.startSec;
        setStatus(`Seeked audio to ${formatSeconds(cue.startSec)}.`);
      },
      onDeleteCue: (cueId) => {
        project.cues = project.cues.filter((c) => c.id !== cueId);
        ports.onSaveProject(project);
        renderAll();
        setStatus(`Removed ${cueId}.`);
      }
    });
  };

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
    renderAll();
    setStatus(`Added AD cue at ${formatSeconds(startSec)}-${formatSeconds(endSec)}.`);
  };

  const setAudioUrl = (url: string): void => {
    if (activeBlobUrl) URL.revokeObjectURL(activeBlobUrl);
    activeBlobUrl = url;
    audioEl.src = url;
  };

  el("btn-load-demo").addEventListener("click", () => {
    const demo = ports.loadDemoTrack(project.config.thresholdDb, project.config.minGapSec);
    loadedAudio = { samples: demo.samples, sampleRate: demo.sampleRate };
    project.mediaName = "demo_workbench_dialogue.wav";
    project.durationSec = demo.durationSec;
    project.gaps = demo.gaps;
    setAudioUrl(demo.audioUrl);
    ports.onSaveProject(project);
    renderAll();
    setStatus(`Loaded synthetic demo track and found ${demo.gaps.length} silence gaps.`);
  });

  el("btn-rescan").addEventListener("click", () => {
    if (!loadedAudio) {
      setStatus("Load a local audio/video file or the demo track first.");
      return;
    }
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
    refreshMetricsAndCode(ports.lintProject(project));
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
      setAudioUrl(decoded.audioUrl);
      ports.onSaveProject(project);
      renderAll();
      setStatus(`Scanned ${file.name}: found ${project.gaps.length} silence gaps.`);
    } catch {
      setStatus(
        `Could not decode audio from ${file.name}; check browser codec support or convert to WAV/MP3.`
      );
    }
  });

  wireImportExportControls(el, () => project, ports, renderAll, setStatus);

  renderAll();
}
