// @module: descstudio.features.export.vttExport
// @purpose: Deterministic WebVTT and SRT cue serializers, VTT parser, HTML track helper, and FFmpeg auto-ducking recipe.
// @depends-on: descstudio.core.types, descstudio.features.cues.langTracks
// @exports: formatVttTimestamp, exportWebVtt, parseWebVtt, exportSrt, buildHtmlTrackSnippet, buildMultiTrackHtmlSnippet, buildFfmpegDuckRecipe

import type { AdCue, DescProject } from "../../core/types";
import { buildMultiTrackHtmlSnippet, getCuesForLanguage, getTrackList } from "../cues/langTracks";

export { buildMultiTrackHtmlSnippet };

export function formatVttTimestamp(sec: number, commaMillis = false): string {
  const safe = Math.max(0, Number.isFinite(sec) ? sec : 0);
  const totalMs = Math.round(safe * 1000);
  const hrs = Math.floor(totalMs / 3600000);
  const mins = Math.floor((totalMs % 3600000) / 60000);
  const secs = Math.floor((totalMs % 60000) / 1000);
  const ms = totalMs % 1000;
  const sep = commaMillis ? "," : ".";
  return (
    `${String(hrs).padStart(2, "0")}:` +
    `${String(mins).padStart(2, "0")}:` +
    `${String(secs).padStart(2, "0")}${sep}${String(ms).padStart(3, "0")}`
  );
}

export function exportWebVtt(project: DescProject, lang?: string): string {
  const track =
    getTrackList(project).find((t) => !lang || t.lang === lang) ?? getTrackList(project)[0]!;
  const lines = [
    "WEBVTT",
    "",
    "NOTE CommonsCraft DescStudio (Apache-2.0, AS-IS, operated autonomously by Miles)",
    `NOTE Project: ${project.title.replace(/[\r\n]+/g, " ").trim()}`,
    `NOTE Language: ${track.lang} (${track.label})`
  ];
  const sorted = getCuesForLanguage(project, track.lang).sort((a, b) => a.startSec - b.startSec);
  sorted.forEach((cue, idx) => {
    lines.push("");
    lines.push(String(idx + 1));
    lines.push(`${formatVttTimestamp(cue.startSec)} --> ${formatVttTimestamp(cue.endSec)}`);
    lines.push(cue.text.replace(/\r?\n/g, " ").trim());
  });
  return lines.join("\n") + "\n";
}

function parseTimestampToSec(raw: string): number {
  const normalized = raw.trim().replace(",", ".");
  const parts = normalized.split(":");
  if (parts.length === 3) {
    const h = Number(parts[0]);
    const m = Number(parts[1]);
    const s = Number(parts[2]);
    return Number.isFinite(h + m + s) ? h * 3600 + m * 60 + s : 0;
  }
  if (parts.length === 2) {
    const m = Number(parts[0]);
    const s = Number(parts[1]);
    return Number.isFinite(m + s) ? m * 60 + s : 0;
  }
  return 0;
}

export function parseWebVtt(content: string): AdCue[] {
  const blocks = content.replace(/\r\n/g, "\n").split(/\n{2,}/);
  const cues: AdCue[] = [];
  for (const block of blocks) {
    const lines = block
      .split("\n")
      .map((l) => l.trim())
      .filter(Boolean);
    const arrowIdx = lines.findIndex((l) => l.includes("-->"));
    if (arrowIdx === -1) {
      continue;
    }
    const timingLine = lines[arrowIdx] ?? "";
    const [rawStart, rawEndPart] = timingLine.split("-->");
    if (!rawStart || !rawEndPart) {
      continue;
    }
    const rawEnd = rawEndPart.trim().split(/\s+/)[0] ?? "";
    const startSec = Math.round(parseTimestampToSec(rawStart) * 100) / 100;
    const endSec = Math.round(parseTimestampToSec(rawEnd) * 100) / 100;
    const text = lines
      .slice(arrowIdx + 1)
      .join(" ")
      .trim();
    cues.push({
      id: `cue-${cues.length + 1}`,
      startSec,
      endSec,
      text
    });
  }
  return cues;
}

export function exportSrt(project: DescProject, lang?: string): string {
  const sorted = getCuesForLanguage(project, lang).sort((a, b) => a.startSec - b.startSec);
  const chunks: string[] = [];
  sorted.forEach((cue, idx) => {
    chunks.push(
      [
        String(idx + 1),
        `${formatVttTimestamp(cue.startSec, true)} --> ${formatVttTimestamp(cue.endSec, true)}`,
        cue.text.replace(/\r?\n/g, " ").trim()
      ].join("\n")
    );
  });
  return chunks.join("\n\n") + (chunks.length > 0 ? "\n" : "");
}

function sanitizeFilename(raw: string, fallback: string): string {
  const clean = raw.replace(/[^a-zA-Z0-9._-]/g, "_").replace(/^_+/, "");
  return clean || fallback;
}

export function buildHtmlTrackSnippet(filename: string): string {
  const cleanName = sanitizeFilename(filename, "descriptions.vtt");
  return `<track kind="descriptions" src="${cleanName}" srclang="en" label="Audio descriptions" />`;
}

export function buildFfmpegDuckRecipe(
  videoFilename: string,
  adWavFilename: string,
  duckDb = -10
): string {
  const video = sanitizeFilename(videoFilename, "input.mp4");
  const adWav = sanitizeFilename(adWavFilename, "descriptions.wav");
  const clampedDuck = Math.max(-24, Math.min(-3, Math.round(duckDb)));
  const ratio = clampedDuck <= -12 ? 6 : 4;
  return (
    `ffmpeg -i "${video}" -i "${adWav}" ` +
    `-filter_complex "[0:a][1:a]sidechaincompress=threshold=0.03:ratio=${ratio}:attack=80:release=350[bg];` +
    `[bg][1:a]amix=inputs=2:duration=first[aout]" ` +
    `-map 0:v -map "[aout]" -c:v copy "output_described.mp4"`
  );
}
