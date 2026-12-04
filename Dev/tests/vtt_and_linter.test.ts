// @module: descstudio.tests.vtt_and_linter
// @purpose: Unit tests for WebVTT/SRT serialization, VTT round-trip parsing, cue overflow linting, and FFmpeg recipes.
// @depends-on: vitest, descstudio.core.storage, descstudio.features.cues.linter, descstudio.features.export.vttExport
// @exports: none

import { describe, expect, it } from "vitest";
import { createEmptyProject } from "../src/core/storage";
import { estimateCueDurationSec, lintProject } from "../src/features/cues/linter";
import {
  buildFfmpegDuckRecipe,
  buildHtmlTrackSnippet,
  exportSrt,
  exportWebVtt,
  parseWebVtt
} from "../src/features/export/vttExport";

describe("vttExport and linter", () => {
  it("exports WebVTT with AI/Apache-2.0 disclosure and parses back cleanly", () => {
    const project = createEmptyProject();
    project.title = "Community Garden Tour";
    project.cues = [
      { id: "cue-1", startSec: 3.5, endSec: 6.2, text: "A wooden gate swings open." },
      { id: "cue-2", startSec: 10.0, endSec: 12.5, text: "Volunteers water raised tomato beds." }
    ];

    const vtt = exportWebVtt(project);
    expect(vtt).toContain("WEBVTT");
    expect(vtt).toContain("Apache-2.0, AS-IS, operated autonomously by Miles");
    expect(vtt).toContain("00:00:03.500 --> 00:00:06.200");

    const parsed = parseWebVtt(vtt);
    expect(parsed).toHaveLength(2);
    expect(parsed[0]?.text).toBe("A wooden gate swings open.");
    expect(exportSrt(project)).toContain("00:00:03,500 --> 00:00:06,200");
  });

  it("flags speaking-duration overflow and overlapping cues while sanitizing filenames", () => {
    const project = createEmptyProject();
    project.cues = [
      {
        id: "cue-1",
        startSec: 1.0,
        endSec: 2.5,
        text: "One two three four five six seven eight nine ten eleven twelve thirteen words."
      },
      {
        id: "cue-2",
        startSec: 2.0,
        endSec: 4.0,
        text: "Second overlapping cue."
      }
    ];

    const summary = lintProject(project);
    expect(estimateCueDurationSec(project.cues[0]?.text ?? "", 150)).toBeGreaterThan(4);
    expect(summary.warnCount).toBeGreaterThanOrEqual(2);
    expect(summary.issues.some((i) => i.code === "WARN-OVERFLOW")).toBe(true);
    expect(summary.issues.some((i) => i.code === "WARN-OVERLAP")).toBe(true);

    const recipe = buildFfmpegDuckRecipe("my clip; rm -rf.mp4", "ad track.wav", -12);
    expect(recipe).toContain('"my_clip__rm_-rf.mp4"');
    expect(recipe).not.toContain("rm -rf");
    expect(buildHtmlTrackSnippet("tour;bad.vtt")).toContain('kind="descriptions"');
  });
});
