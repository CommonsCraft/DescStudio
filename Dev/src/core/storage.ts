// @module: descstudio.core.storage
// @purpose: Local browser persistence, schema sanitization, time formatting, and default project factory.
// @depends-on: descstudio.core.types
// @exports: STORAGE_KEY, DEFAULT_CONFIG, createEmptyProject, sanitizeProject, loadProjectFromStorage, saveProjectToStorage, formatSeconds

import type { AdCue, DescProject, DetectorConfig, LanguageTrack, SilenceGap } from "./types";

export const STORAGE_KEY = "commonscraft.descstudio.project.v1";

export const DEFAULT_CONFIG: DetectorConfig = {
  thresholdDb: -38,
  minGapSec: 1.5,
  frameMs: 50,
  speechWpm: 150,
  normalizeNarration: true
};

function clampNumber(raw: unknown, fallback: number, min: number, max: number): number {
  if (typeof raw !== "number" || !Number.isFinite(raw)) {
    return fallback;
  }
  return Math.min(max, Math.max(min, raw));
}

function normalizeGap(raw: unknown, index: number): SilenceGap {
  const obj = typeof raw === "object" && raw !== null ? (raw as Record<string, unknown>) : {};
  const startSec = clampNumber(obj["startSec"], 0, 0, 86400);
  const endSec = clampNumber(obj["endSec"], startSec + 1.5, startSec, 86400);
  const durationSec = Math.round((endSec - startSec) * 100) / 100;
  return {
    id: typeof obj["id"] === "string" && obj["id"].trim() ? obj["id"].trim() : `gap-${index + 1}`,
    startSec: Math.round(startSec * 100) / 100,
    endSec: Math.round(endSec * 100) / 100,
    durationSec,
    averageDb: Math.round(clampNumber(obj["averageDb"], -60, -96, 0) * 10) / 10
  };
}

function normalizeCue(raw: unknown, index: number): AdCue {
  const obj = typeof raw === "object" && raw !== null ? (raw as Record<string, unknown>) : {};
  const startSec = Math.round(clampNumber(obj["startSec"], 0, 0, 86400) * 100) / 100;
  const endSec = Math.round(clampNumber(obj["endSec"], startSec + 2, 0, 86400) * 100) / 100;
  const cue: AdCue = {
    id: typeof obj["id"] === "string" && obj["id"].trim() ? obj["id"].trim() : `cue-${index + 1}`,
    startSec,
    endSec,
    text: typeof obj["text"] === "string" ? obj["text"] : ""
  };
  if (typeof obj["matchedGapId"] === "string" && obj["matchedGapId"].trim()) {
    cue.matchedGapId = obj["matchedGapId"].trim();
  }
  return cue;
}

function normalizeLanguageTrack(raw: unknown): LanguageTrack | null {
  const obj = typeof raw === "object" && raw !== null ? (raw as Record<string, unknown>) : {};
  const rawLang = typeof obj["lang"] === "string" ? obj["lang"].trim().toLowerCase() : "";
  const lang = rawLang.replace(/[^a-z0-9-]/g, "").slice(0, 12);
  if (!lang) return null;
  const label =
    typeof obj["label"] === "string" && obj["label"].trim()
      ? obj["label"].trim().slice(0, 40)
      : lang.toUpperCase();
  const rawMap =
    typeof obj["textByCueId"] === "object" && obj["textByCueId"] !== null
      ? (obj["textByCueId"] as Record<string, unknown>)
      : {};
  const textByCueId: Record<string, string> = {};
  for (const [k, v] of Object.entries(rawMap)) {
    if (typeof v === "string") {
      textByCueId[k] = v;
    }
  }
  return { lang, label, textByCueId };
}

export function createEmptyProject(): DescProject {
  return {
    schemaVersion: 1,
    title: "Untitled Audio Description Project",
    mediaName: "No local media loaded yet",
    durationSec: 24,
    updatedAtIso: new Date().toISOString(),
    language: "en",
    languageLabel: "English",
    altTracks: [],
    config: { ...DEFAULT_CONFIG },
    gaps: [],
    cues: []
  };
}

export function sanitizeProject(raw: unknown): DescProject {
  const obj = typeof raw === "object" && raw !== null ? (raw as Record<string, unknown>) : {};
  const cfgRaw =
    typeof obj["config"] === "object" && obj["config"] !== null
      ? (obj["config"] as Record<string, unknown>)
      : {};
  const rawGaps = Array.isArray(obj["gaps"]) ? obj["gaps"] : [];
  const rawCues = Array.isArray(obj["cues"]) ? obj["cues"] : [];
  const rawAltTracks = Array.isArray(obj["altTracks"]) ? obj["altTracks"] : [];
  const primaryLang =
    typeof obj["language"] === "string" && obj["language"].trim()
      ? obj["language"]
          .trim()
          .toLowerCase()
          .replace(/[^a-z0-9-]/g, "")
          .slice(0, 12) || "en"
      : "en";
  const primaryLabel =
    typeof obj["languageLabel"] === "string" && obj["languageLabel"].trim()
      ? obj["languageLabel"].trim().slice(0, 40)
      : "English";

  return {
    schemaVersion: 1,
    title:
      typeof obj["title"] === "string" && obj["title"].trim()
        ? obj["title"].trim()
        : "Untitled Audio Description Project",
    mediaName:
      typeof obj["mediaName"] === "string" && obj["mediaName"].trim()
        ? obj["mediaName"].trim()
        : "Local media",
    durationSec: clampNumber(obj["durationSec"], 24, 0, 86400),
    updatedAtIso:
      typeof obj["updatedAtIso"] === "string" && obj["updatedAtIso"].trim()
        ? obj["updatedAtIso"].trim()
        : new Date().toISOString(),
    language: primaryLang,
    languageLabel: primaryLabel,
    altTracks: rawAltTracks
      .map((t) => normalizeLanguageTrack(t))
      .filter((t): t is LanguageTrack => t !== null && t.lang !== primaryLang),
    config: {
      thresholdDb: clampNumber(cfgRaw["thresholdDb"], DEFAULT_CONFIG.thresholdDb, -80, -10),
      minGapSec: clampNumber(cfgRaw["minGapSec"], DEFAULT_CONFIG.minGapSec, 0.4, 30),
      frameMs: clampNumber(cfgRaw["frameMs"], DEFAULT_CONFIG.frameMs, 20, 200),
      speechWpm: clampNumber(cfgRaw["speechWpm"], DEFAULT_CONFIG.speechWpm, 90, 220),
      normalizeNarration:
        typeof cfgRaw["normalizeNarration"] === "boolean" ? cfgRaw["normalizeNarration"] : true
    },
    gaps: rawGaps.map((g, i) => normalizeGap(g, i)),
    cues: rawCues.map((c, i) => normalizeCue(c, i))
  };
}

export function loadProjectFromStorage(storage: Storage | null): DescProject | null {
  if (!storage) {
    return null;
  }
  try {
    const raw = storage.getItem(STORAGE_KEY);
    if (!raw) {
      return null;
    }
    return sanitizeProject(JSON.parse(raw));
  } catch {
    return null;
  }
}

export function saveProjectToStorage(storage: Storage | null, project: DescProject): boolean {
  if (!storage) {
    return false;
  }
  try {
    const payload = JSON.stringify({
      ...project,
      updatedAtIso: new Date().toISOString()
    });
    storage.setItem(STORAGE_KEY, payload);
    return true;
  } catch {
    return false;
  }
}

export function formatSeconds(sec: number): string {
  const safe = Math.max(0, Number.isFinite(sec) ? sec : 0);
  const mins = Math.floor(safe / 60);
  const rem = safe - mins * 60;
  return `${String(mins).padStart(2, "0")}:${rem.toFixed(1).padStart(4, "0")}`;
}
