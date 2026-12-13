// @module: descstudio.core.types
// @purpose: Shared TypeScript domain contracts for audio description projects, silence gaps, cues, tracks, and lint results.
// @depends-on: none
// @exports: SilenceGap, AdCue, LanguageTrack, DetectorConfig, DescProject, LintSeverity, LintIssue, LintSummary

export interface SilenceGap {
  id: string;
  startSec: number;
  endSec: number;
  durationSec: number;
  averageDb: number;
}

export interface AdCue {
  id: string;
  startSec: number;
  endSec: number;
  text: string;
  matchedGapId?: string;
}

export interface LanguageTrack {
  lang: string;
  label: string;
  textByCueId: Record<string, string>;
}

export interface DetectorConfig {
  thresholdDb: number;
  minGapSec: number;
  frameMs: number;
  speechWpm: number;
  normalizeNarration?: boolean;
}

export interface DescProject {
  schemaVersion: number;
  title: string;
  mediaName: string;
  durationSec: number;
  updatedAtIso: string;
  language?: string;
  languageLabel?: string;
  altTracks?: LanguageTrack[];
  config: DetectorConfig;
  gaps: SilenceGap[];
  cues: AdCue[];
}

export type LintSeverity = "error" | "warn" | "info";

export interface LintIssue {
  code: string;
  severity: LintSeverity;
  message: string;
  cueId?: string;
}

export interface LintSummary {
  score: number;
  cueCount: number;
  gapCount: number;
  errorCount: number;
  warnCount: number;
  issues: LintIssue[];
}
