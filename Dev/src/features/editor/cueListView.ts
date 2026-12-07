// @module: descstudio.features.editor.cueListView
// @purpose: DOM builder for interactive Audio Description cue cards with timing, lint feedback, and TTS preview.
// @depends-on: descstudio.core.types, descstudio.features.cues.linter
// @exports: renderCueCards

import type { AdCue, LintIssue } from "../../core/types";
import { estimateCueDurationSec } from "../cues/linter";

export interface CueListHandlers {
  speechWpm: number;
  issuesByCue: Map<string, LintIssue[]>;
  recordedCueIds: ReadonlySet<string>;
  recordingCueId: string | null;
  onUpdateCue: (cueId: string, patch: Partial<AdCue>) => void;
  onSpeakCue: (cue: AdCue) => void;
  onRecordCue: (cue: AdCue) => void;
  onSeekCue: (cue: AdCue) => void;
  onDeleteCue: (cueId: string) => void;
}

function buildNumberInput(
  label: string,
  value: number,
  action: string,
  onChange: (nextVal: number) => void
): HTMLLabelElement {
  const wrap = document.createElement("label");
  wrap.className = "field-label";
  wrap.textContent = label;
  const input = document.createElement("input");
  input.type = "number";
  input.step = "0.1";
  input.min = "0";
  input.value = String(value);
  input.setAttribute("data-cue-action", action);
  input.addEventListener("change", () => {
    const parsed = Number(input.value);
    if (Number.isFinite(parsed) && parsed >= 0) {
      onChange(Math.round(parsed * 100) / 100);
    }
  });
  wrap.appendChild(input);
  return wrap;
}

export function renderCueCards(
  container: HTMLElement,
  cues: AdCue[],
  handlers: CueListHandlers
): void {
  container.replaceChildren();
  if (cues.length === 0) {
    const empty = document.createElement("p");
    empty.className = "muted";
    empty.textContent =
      "No Audio Description cues yet. Click a detected silence gap above or press + Add AD Cue.";
    container.appendChild(empty);
    return;
  }

  cues.forEach((cue, index) => {
    const card = document.createElement("article");
    card.className = "cue-card";
    card.id = `card-${cue.id}`;

    const toolbar = document.createElement("div");
    toolbar.className = "block-toolbar";

    const badge = document.createElement("span");
    badge.className = "badge";
    const windowSec = Math.max(0, cue.endSec - cue.startSec);
    const estSec = estimateCueDurationSec(cue.text, handlers.speechWpm);
    badge.textContent = `Cue ${index + 1} (${cue.id}) · Window ${windowSec.toFixed(1)}s · Est. speech ~${estSec.toFixed(1)}s`;
    toolbar.appendChild(badge);

    const actions = document.createElement("div");
    actions.className = "btn-group";

    const seekBtn = document.createElement("button");
    seekBtn.type = "button";
    seekBtn.className = "btn-sm";
    seekBtn.textContent = "Seek Audio";
    seekBtn.setAttribute("data-cue-action", "seek");
    seekBtn.addEventListener("click", () => handlers.onSeekCue(cue));

    const speakBtn = document.createElement("button");
    speakBtn.type = "button";
    speakBtn.className = "btn-sm";
    speakBtn.textContent = "Preview TTS";
    speakBtn.setAttribute("data-cue-action", "speak");
    speakBtn.addEventListener("click", () => handlers.onSpeakCue(cue));

    const recBtn = document.createElement("button");
    recBtn.type = "button";
    recBtn.className = "btn-sm";
    const isRecording = handlers.recordingCueId === cue.id;
    const hasClip = handlers.recordedCueIds.has(cue.id);
    recBtn.textContent = isRecording ? "Stop Mic" : hasClip ? "Re-record Mic" : "Record Mic";
    recBtn.setAttribute("data-cue-action", "record");
    recBtn.addEventListener("click", () => handlers.onRecordCue(cue));

    const delBtn = document.createElement("button");
    delBtn.type = "button";
    delBtn.className = "btn-sm btn-danger";
    delBtn.textContent = "Remove";
    delBtn.setAttribute("data-cue-action", "delete");
    delBtn.addEventListener("click", () => handlers.onDeleteCue(cue.id));

    actions.append(seekBtn, speakBtn, recBtn, delBtn);
    toolbar.appendChild(actions);

    const timingRow = document.createElement("div");
    timingRow.className = "cue-timing-grid";
    timingRow.append(
      buildNumberInput("Start (sec)", cue.startSec, "start", (val) =>
        handlers.onUpdateCue(cue.id, { startSec: val })
      ),
      buildNumberInput("End (sec)", cue.endSec, "end", (val) =>
        handlers.onUpdateCue(cue.id, { endSec: val })
      )
    );

    const textWrap = document.createElement("label");
    textWrap.className = "field-label";
    textWrap.textContent =
      "Audio description cue text (concise, present tense, objective visual detail)";
    const textarea = document.createElement("textarea");
    textarea.rows = 2;
    textarea.value = cue.text;
    textarea.placeholder = "Example: A wooden door opens onto a sunlit workshop bench.";
    textarea.setAttribute("data-cue-action", "text");
    textarea.addEventListener("input", () => {
      handlers.onUpdateCue(cue.id, { text: textarea.value });
    });
    textWrap.appendChild(textarea);

    card.append(toolbar, timingRow, textWrap);

    const cueIssues = handlers.issuesByCue.get(cue.id) ?? [];
    if (cueIssues.length === 0) {
      const ok = document.createElement("p");
      ok.className = "lint-ok";
      ok.textContent = "Cue timing fits cleanly inside its window.";
      card.appendChild(ok);
    } else {
      const list = document.createElement("ul");
      list.className = "lint-list";
      for (const issue of cueIssues) {
        const li = document.createElement("li");
        li.className = issue.severity === "info" ? "lint-info" : "lint-warn";
        li.textContent = `[${issue.code}] ${issue.message}`;
        list.appendChild(li);
      }
      card.appendChild(list);
    }

    container.appendChild(card);
  });
}
