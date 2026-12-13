// @module: descstudio.tests.normalization_and_tracks
// @purpose: Unit tests for AD narration RMS/peak loudness normalization and multi-language AD tracks.
// @depends-on: vitest, descstudio.core.storage, descstudio.features.audio.stemBuilder, descstudio.features.cues.langTracks, descstudio.features.cues.linter, descstudio.features.export.vttExport
// @exports: none

import { describe, expect, it } from "vitest";
import { createEmptyProject, sanitizeProject } from "../src/core/storage";
import {
  buildAdStemSamples,
  computeActiveRmsDbfs,
  normalizeNarrationClip
} from "../src/features/audio/stemBuilder";
import {
  addLanguageTrack,
  buildMultiTrackHtmlSnippet,
  getCuesForLanguage,
  setCueTextForLanguage
} from "../src/features/cues/langTracks";
import { lintProject } from "../src/features/cues/linter";
import { exportSrt, exportWebVtt } from "../src/features/export/vttExport";

describe("DescStudio v1.0.0 normalization & multi-language tracks", () => {
  it("boosts quiet narration toward -16 dBFS without exceeding peak ceiling", () => {
    const quiet = new Float32Array(1600);
    for (let i = 0; i < quiet.length; i++) {
      quiet[i] = 0.03 * Math.sin((2 * Math.PI * 240 * i) / 16000);
    }
    const beforeDb = computeActiveRmsDbfs(quiet);
    const normed = normalizeNarrationClip(quiet, -16, 0.92);
    const afterDb = computeActiveRmsDbfs(normed);
    expect(afterDb).toBeGreaterThan(beforeDb + 10);
    const peak = Math.max(...Array.from(normed).map((v) => Math.abs(v)));
    expect(peak).toBeLessThanOrEqual(0.921);

    const silent = new Float32Array(256);
    expect(computeActiveRmsDbfs(normalizeNarrationClip(silent))).toBe(-96);

    const stem = buildAdStemSamples(
      3,
      [{ id: "c1", startSec: 0.5, endSec: 2.0, text: "Door opens." }],
      new Map([["c1", quiet]]),
      16000,
      true
    );
    expect(Math.abs(stem[8005] ?? 0)).toBeGreaterThan(0.05);
  });

  it("manages multi-language AD tracks, localized linting, and multi-track HTML/VTT/SRT export", () => {
    const project = sanitizeProject({
      ...createEmptyProject(),
      title: "Clinic Tour",
      cues: [{ id: "cue-1", startSec: 1.0, endSec: 4.5, text: "Nurse waves hello." }]
    });

    const addRes = addLanguageTrack(project, "ES", "Spanish");
    expect(addRes.added).toBe(true);
    setCueTextForLanguage(project, "es", "cue-1", "La enfermera saluda.");

    const esCues = getCuesForLanguage(project, "es");
    expect(esCues[0]?.text).toBe("La enfermera saluda.");
    expect(lintProject(project, "es").errorCount).toBe(0);

    const vttEs = exportWebVtt(project, "es");
    expect(vttEs).toContain("NOTE Language: es (Spanish)");
    expect(vttEs).toContain("La enfermera saluda.");
    expect(exportSrt(project, "es")).toContain("La enfermera saluda.");

    const snippet = buildMultiTrackHtmlSnippet("clinic-tour", project);
    expect(snippet).toContain('srclang="en" label="English AD" default');
    expect(snippet).toContain('src="clinic-tour.es.vtt" srclang="es" label="Spanish AD"');
  });
});
