// @module: descstudio.features.cues.langTracks
// @purpose: Multi-language Audio Description track resolution, editing, validation, and HTML <track> snippet builder.
// @depends-on: descstudio.core.types
// @exports: TrackMeta, sanitizeLangCode, getTrackList, getCuesForLanguage, setCueTextForLanguage, addLanguageTrack, buildMultiTrackHtmlSnippet

import type { AdCue, DescProject } from "../../core/types";

export interface TrackMeta {
  lang: string;
  label: string;
  isPrimary: boolean;
}

export function sanitizeLangCode(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9-]/g, "")
    .slice(0, 12);
}

export function getTrackList(project: DescProject): TrackMeta[] {
  const primaryLang = sanitizeLangCode(project.language ?? "en") || "en";
  const primaryLabel = project.languageLabel?.trim() || "English";
  const tracks: TrackMeta[] = [{ lang: primaryLang, label: primaryLabel, isPrimary: true }];
  for (const alt of project.altTracks ?? []) {
    const code = sanitizeLangCode(alt.lang);
    if (code && code !== primaryLang && !tracks.some((t) => t.lang === code)) {
      tracks.push({ lang: code, label: alt.label.trim() || code.toUpperCase(), isPrimary: false });
    }
  }
  return tracks;
}

export function getCuesForLanguage(project: DescProject, lang?: string): AdCue[] {
  const primaryLang = sanitizeLangCode(project.language ?? "en") || "en";
  const target = lang ? sanitizeLangCode(lang) : primaryLang;
  if (!target || target === primaryLang) {
    return project.cues.map((c) => ({ ...c }));
  }
  const alt = (project.altTracks ?? []).find((t) => sanitizeLangCode(t.lang) === target);
  return project.cues.map((c) => ({
    ...c,
    text: alt?.textByCueId[c.id] ?? ""
  }));
}

export function setCueTextForLanguage(
  project: DescProject,
  lang: string,
  cueId: string,
  text: string
): void {
  const primaryLang = sanitizeLangCode(project.language ?? "en") || "en";
  const target = sanitizeLangCode(lang) || primaryLang;
  if (target === primaryLang) {
    project.cues = project.cues.map((c) => (c.id === cueId ? { ...c, text } : c));
    return;
  }
  project.altTracks = project.altTracks ?? [];
  const alt = project.altTracks.find((t) => sanitizeLangCode(t.lang) === target);
  if (alt) {
    alt.textByCueId[cueId] = text;
  }
}

export function addLanguageTrack(
  project: DescProject,
  rawLang: string,
  rawLabel: string
): { added: boolean; lang: string; label: string; reason: string } {
  const lang = sanitizeLangCode(rawLang);
  if (!lang || lang.length < 2) {
    return {
      added: false,
      lang: "",
      label: "",
      reason: "Enter a 2+ character BCP-47 language code (e.g. es, fr, pt-br)."
    };
  }
  const primaryLang = sanitizeLangCode(project.language ?? "en") || "en";
  if (lang === primaryLang || (project.altTracks ?? []).some((t) => t.lang === lang)) {
    return { added: false, lang, label: "", reason: `Language track "${lang}" already exists.` };
  }
  const label = rawLabel.trim().slice(0, 40) || lang.toUpperCase();
  project.altTracks = [...(project.altTracks ?? []), { lang, label, textByCueId: {} }];
  return { added: true, lang, label, reason: `Added "${label}" (${lang}) AD track.` };
}

function cleanTrackSlug(raw: string): string {
  return raw.replace(/[^a-zA-Z0-9._-]/g, "_").replace(/^_+/, "") || "descriptions";
}

export function buildMultiTrackHtmlSnippet(baseSlug: string, project: DescProject): string {
  const slug = cleanTrackSlug(baseSlug);
  return getTrackList(project)
    .map((track) => {
      const src = track.isPrimary ? `${slug}.vtt` : `${slug}.${track.lang}.vtt`;
      const defAttr = track.isPrimary ? " default" : "";
      return `<track kind="descriptions" src="${src}" srclang="${track.lang}" label="${track.label} AD"${defAttr} />`;
    })
    .join("\n");
}
