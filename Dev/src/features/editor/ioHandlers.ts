// @module: descstudio.features.editor.ioHandlers
// @purpose: Localized WebVTT/SRT/WAV/JSON export downloads and JSON/WebVTT import wiring for DescStudio.
// @depends-on: descstudio.core.types
// @exports: slugName, triggerTextDownload, wireImportExportControls

import type { AdCue, DescProject } from "../../core/types";

export interface IoPorts {
  exportWebVtt: (project: DescProject, lang?: string) => string;
  parseWebVtt: (content: string) => AdCue[];
  exportSrt: (project: DescProject, lang?: string) => string;
  buildStemWav: (project: DescProject) => Uint8Array;
  onSaveProject: (project: DescProject) => void;
}

export function slugName(title: string): string {
  const slug = title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return slug || "descriptions";
}

export function triggerTextDownload(filename: string, content: string, mime: string): void {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function localizedExportName(project: DescProject, activeLang: string, ext: string): string {
  const primary = project.language?.trim() || "en";
  const base = slugName(project.title);
  return activeLang && activeLang !== primary ? `${base}.${activeLang}.${ext}` : `${base}.${ext}`;
}

export function wireImportExportControls(
  el: <T extends HTMLElement>(id: string) => T,
  getProject: () => DescProject,
  getActiveLang: () => string,
  ports: IoPorts,
  onImported: () => void,
  setStatus: (msg: string) => void
): void {
  el("btn-export-vtt").addEventListener("click", () => {
    const project = getProject();
    const lang = getActiveLang();
    triggerTextDownload(
      localizedExportName(project, lang, "vtt"),
      ports.exportWebVtt(project, lang),
      "text/vtt;charset=utf-8"
    );
    setStatus(`Exported WebVTT (${lang}) Audio Description track locally.`);
  });

  el("btn-export-srt").addEventListener("click", () => {
    const project = getProject();
    const lang = getActiveLang();
    triggerTextDownload(
      localizedExportName(project, lang, "srt"),
      ports.exportSrt(project, lang),
      "text/plain;charset=utf-8"
    );
    setStatus(`Exported SRT (${lang}) cue file locally.`);
  });

  el("btn-export-wav").addEventListener("click", () => {
    const project = getProject();
    const wavBytes = ports.buildStemWav(project);
    const wavCopy = new Uint8Array(wavBytes.byteLength);
    wavCopy.set(wavBytes);
    const blob = new Blob([wavCopy], { type: "audio/wav" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `${slugName(project.title)}_ad_stem.wav`;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    setStatus("Exported local AD narration stem WAV.");
  });

  el("btn-export-json").addEventListener("click", () => {
    const project = getProject();
    triggerTextDownload(
      `${slugName(project.title)}.descstudio.json`,
      JSON.stringify(project, null, 2),
      "application/json"
    );
    setStatus("Saved .descstudio.json project file locally.");
  });

  const importInput = el<HTMLInputElement>("input-import-file");
  el("btn-import-json").addEventListener("click", () => importInput.click());
  importInput.addEventListener("change", async () => {
    const file = importInput.files?.[0];
    if (!file) return;
    const project = getProject();
    try {
      const raw = await file.text();
      if (file.name.toLowerCase().endsWith(".vtt")) {
        project.cues = ports.parseWebVtt(raw);
        setStatus(`Imported ${project.cues.length} cues from ${file.name}.`);
      } else {
        const parsed = JSON.parse(raw) as DescProject;
        project.title = typeof parsed.title === "string" ? parsed.title : project.title;
        project.cues = Array.isArray(parsed.cues) ? parsed.cues : [];
        project.gaps = Array.isArray(parsed.gaps) ? parsed.gaps : [];
        if (Array.isArray(parsed.altTracks)) {
          project.altTracks = parsed.altTracks;
        }
        setStatus(`Loaded project ${file.name}.`);
      }
      ports.onSaveProject(project);
      onImported();
    } catch {
      setStatus(`Invalid project or WebVTT file: ${file.name}.`);
    } finally {
      importInput.value = "";
    }
  });
}
