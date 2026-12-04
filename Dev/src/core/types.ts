// @module: descstudio.core.types
// @purpose: Shared TypeScript domain contracts for audio description projects, silence gaps, cues, and lint results.
// @depends-on: none
// @exports: SilenceGap, AdCue, DetectorConfig, DescProject, LintSeverity, LintIssue, LintSummary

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

export interface DetectorConfig {
  thresholdDb: number;
  minGapSec: number;
  frameMs: number;
  speechWpm: number;
}

export interface DescProject {
  schemaVersion: 1;
  title: string;
  mediaName: string;
  durationSec: number;
  updatedAtIso: string;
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
