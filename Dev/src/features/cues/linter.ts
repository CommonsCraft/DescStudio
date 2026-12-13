// @module: descstudio.features.cues.linter
// @purpose: Deterministic Audio Description cue duration estimator and timing/overlap/gap linter.
// @depends-on: descstudio.core.types, descstudio.features.cues.langTracks
// @exports: estimateCueDurationSec, lintProject

import type { AdCue, DescProject, LintIssue, LintSummary, SilenceGap } from "../../core/types";
import { getCuesForLanguage } from "./langTracks";

export function estimateCueDurationSec(text: string, speechWpm = 150): number {
  const words = text.trim().split(/\s+/).filter(Boolean).length;
  if (words === 0) {
    return 0;
  }
  const safeWpm = Math.max(60, speechWpm);
  return Math.round(((words / safeWpm) * 60 + 0.35) * 100) / 100;
}

function findMatchingGap(cue: AdCue, gaps: SilenceGap[]): SilenceGap | undefined {
  if (cue.matchedGapId) {
    const byId = gaps.find((g) => g.id === cue.matchedGapId);
    if (byId) {
      return byId;
    }
  }
  return gaps.find((g) => cue.startSec < g.endSec && cue.endSec > g.startSec);
}

export function lintProject(project: DescProject, activeLang?: string): LintSummary {
  const issues: LintIssue[] = [];
  if (!project.title.trim()) {
    issues.push({
      code: "WARN-TITLE",
      severity: "warn",
      message: "Project title is blank."
    });
  }

  const cues = getCuesForLanguage(project, activeLang);
  const sorted = [...cues].sort((a, b) => a.startSec - b.startSec);
  for (let i = 0; i < sorted.length; i++) {
    const cue = sorted[i];
    if (!cue) {
      continue;
    }
    if (!cue.text.trim()) {
      issues.push({
        code: "ERR-EMPTY",
        severity: "error",
        message: `Cue ${i + 1} has empty description text.`,
        cueId: cue.id
      });
    }
    if (cue.endSec <= cue.startSec) {
      issues.push({
        code: "ERR-RANGE",
        severity: "error",
        message: `Cue ${i + 1} end time (${cue.endSec.toFixed(1)}s) must exceed start time.`,
        cueId: cue.id
      });
      continue;
    }

    const windowSec = cue.endSec - cue.startSec;
    const estSec = estimateCueDurationSec(cue.text, project.config.speechWpm);
    if (estSec > windowSec + 0.15) {
      issues.push({
        code: "WARN-OVERFLOW",
        severity: "warn",
        message: `Cue ${i + 1} needs ~${estSec.toFixed(1)}s at ${project.config.speechWpm} WPM, exceeding its ${windowSec.toFixed(1)}s window.`,
        cueId: cue.id
      });
    }

    const gap = findMatchingGap(cue, project.gaps);
    if (gap && (cue.startSec < gap.startSec - 0.1 || cue.endSec > gap.endSec + 0.1)) {
      issues.push({
        code: "INFO-GAP-SPILL",
        severity: "info",
        message: `Cue ${i + 1} extends slightly outside ${gap.id} (${gap.startSec.toFixed(1)}s-${gap.endSec.toFixed(1)}s).`,
        cueId: cue.id
      });
    }

    const next = sorted[i + 1];
    if (next && cue.endSec > next.startSec) {
      issues.push({
        code: "WARN-OVERLAP",
        severity: "warn",
        message: `Cue ${i + 1} overlaps the following cue at ${next.startSec.toFixed(1)}s.`,
        cueId: cue.id
      });
    }
  }

  const errorCount = issues.filter((x) => x.severity === "error").length;
  const warnCount = issues.filter((x) => x.severity === "warn").length;
  const infoCount = issues.filter((x) => x.severity === "info").length;
  const score = Math.max(0, Math.min(100, 100 - errorCount * 20 - warnCount * 10 - infoCount * 3));

  return {
    score,
    cueCount: project.cues.length,
    gapCount: project.gaps.length,
    errorCount,
    warnCount,
    issues
  };
}
