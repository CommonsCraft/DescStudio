// @module: descstudio.features.editor.timelineView
// @purpose: Accessible timeline visualization for detected silence gaps and Audio Description cues.
// @depends-on: descstudio.core.types, descstudio.core.storage
// @exports: renderTimelineTrack

import { formatSeconds } from "../../core/storage";
import type { AdCue, SilenceGap } from "../../core/types";

export interface TimelineHandlers {
  onAddAtGap: (gap: SilenceGap) => void;
  onFocusCue: (cueId: string) => void;
}

export function renderTimelineTrack(
  container: HTMLElement,
  durationSec: number,
  gaps: SilenceGap[],
  cues: AdCue[],
  handlers: TimelineHandlers
): void {
  container.replaceChildren();
  const safeDuration = Math.max(1, durationSec);

  const track = document.createElement("div");
  track.className = "timeline-track";
  track.setAttribute("role", "group");
  track.setAttribute("aria-label", "Detected silence gaps and cue placements");

  for (const gap of gaps) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "timeline-gap";
    const leftPct = Math.min(99, (gap.startSec / safeDuration) * 100);
    const widthPct = Math.max(3, ((gap.endSec - gap.startSec) / safeDuration) * 100);
    btn.style.left = `${leftPct.toFixed(2)}%`;
    btn.style.width = `${Math.min(100 - leftPct, widthPct).toFixed(2)}%`;
    btn.title = `Add AD cue in ${gap.id}: ${formatSeconds(gap.startSec)}-${formatSeconds(gap.endSec)} (${gap.durationSec.toFixed(1)}s)`;
    btn.setAttribute(
      "aria-label",
      `Add AD cue at silence gap ${gap.id}, ${gap.startSec.toFixed(1)} to ${gap.endSec.toFixed(1)} seconds`
    );
    btn.textContent = `+ ${gap.durationSec.toFixed(1)}s`;
    btn.addEventListener("click", () => handlers.onAddAtGap(gap));
    track.appendChild(btn);
  }

  for (const cue of cues) {
    const marker = document.createElement("button");
    marker.type = "button";
    marker.className = "timeline-cue";
    const leftPct = Math.min(98, (cue.startSec / safeDuration) * 100);
    const widthPct = Math.max(3, (Math.max(0.2, cue.endSec - cue.startSec) / safeDuration) * 100);
    marker.style.left = `${leftPct.toFixed(2)}%`;
    marker.style.width = `${Math.min(100 - leftPct, widthPct).toFixed(2)}%`;
    marker.title = `Jump to cue at ${formatSeconds(cue.startSec)}`;
    marker.setAttribute("aria-label", `Jump to cue at ${cue.startSec.toFixed(1)} seconds`);
    marker.textContent = cue.id;
    marker.addEventListener("click", () => handlers.onFocusCue(cue.id));
    track.appendChild(marker);
  }

  container.appendChild(track);

  const gapStrip = document.createElement("div");
  gapStrip.className = "gap-pill-row";
  if (gaps.length === 0) {
    const empty = document.createElement("p");
    empty.className = "muted";
    empty.textContent =
      "No silence gaps detected yet. Load the synthetic demo track or a local video/audio file.";
    gapStrip.appendChild(empty);
  } else {
    for (const gap of gaps) {
      const chip = document.createElement("button");
      chip.type = "button";
      chip.className = "btn-sm";
      chip.setAttribute("data-gap-id", gap.id);
      chip.textContent = `${gap.id}: ${formatSeconds(gap.startSec)}-${formatSeconds(gap.endSec)} (${gap.durationSec.toFixed(1)}s)`;
      chip.addEventListener("click", () => handlers.onAddAtGap(gap));
      gapStrip.appendChild(chip);
    }
  }
  container.appendChild(gapStrip);
}
