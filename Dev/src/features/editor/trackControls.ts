// @module: descstudio.features.editor.trackControls
// @purpose: Snapshot backup selector and multi-language Audio Description track control wiring.
// @depends-on: descstudio.core.types, descstudio.core.snapshots, descstudio.features.cues.langTracks
// @exports: TrackControlPorts, wireTrackControls

import type { ProjectSnapshot } from "../../core/snapshots";
import type { DescProject } from "../../core/types";
import { addLanguageTrack, getTrackList } from "../cues/langTracks";

export interface TrackControlPorts {
  listSnapshots: () => ProjectSnapshot[];
  captureSnapshot: (project: DescProject, label?: string) => ProjectSnapshot[];
  restoreSnapshot: (id: string) => DescProject | null;
  onSaveProject: (project: DescProject) => void;
}

export function renderSnapshotDropdown(
  selectEl: HTMLSelectElement,
  snaps: readonly ProjectSnapshot[]
): void {
  selectEl.innerHTML = "";
  if (snaps.length === 0) {
    const opt = document.createElement("option");
    opt.value = "";
    opt.textContent = "No snapshots saved yet";
    selectEl.append(opt);
    return;
  }
  for (const snap of snaps) {
    const opt = document.createElement("option");
    opt.value = snap.id;
    opt.textContent = `${snap.savedAtIso.slice(11, 19)} · ${snap.label}`;
    selectEl.append(opt);
  }
}

export function renderLanguageDropdown(
  selectEl: HTMLSelectElement,
  project: DescProject,
  activeLang: string
): string {
  const tracks = getTrackList(project);
  selectEl.innerHTML = "";
  let resolved = tracks[0]?.lang ?? "en";
  for (const track of tracks) {
    const opt = document.createElement("option");
    opt.value = track.lang;
    opt.textContent = track.isPrimary
      ? `${track.label} (${track.lang} · Primary)`
      : `${track.label} (${track.lang})`;
    if (track.lang === activeLang) {
      opt.selected = true;
      resolved = track.lang;
    }
    selectEl.append(opt);
  }
  return resolved;
}

export function wireTrackControls(
  el: <T extends HTMLElement>(id: string) => T,
  state: {
    getProject: () => DescProject;
    setProject: (next: DescProject) => void;
    getActiveLang: () => string;
    setActiveLang: (lang: string) => void;
    onChanged: () => void;
    setStatus: (msg: string) => void;
  },
  ports: TrackControlPorts
): { refreshSelectors: () => void } {
  const snapshotSelect = el<HTMLSelectElement>("select-snapshot");
  const langSelect = el<HTMLSelectElement>("select-ad-lang");
  const normCheckbox = el<HTMLInputElement>("opt-normalize-ad");

  const refreshSelectors = (): void => {
    const project = state.getProject();
    normCheckbox.checked = project.config.normalizeNarration !== false;
    state.setActiveLang(renderLanguageDropdown(langSelect, project, state.getActiveLang()));
  };

  normCheckbox.addEventListener("change", () => {
    const project = state.getProject();
    project.config.normalizeNarration = normCheckbox.checked;
    ports.onSaveProject(project);
    state.setStatus(
      normCheckbox.checked
        ? "Enabled local AD narration loudness normalization (-16 dBFS)."
        : "Disabled narration loudness normalization."
    );
  });

  langSelect.addEventListener("change", () => {
    state.setActiveLang(langSelect.value);
    state.onChanged();
    state.setStatus(`Switched active AD track to "${langSelect.value}".`);
  });

  el("btn-add-lang").addEventListener("click", () => {
    const codeInput = el<HTMLInputElement>("input-new-lang-code");
    const labelInput = el<HTMLInputElement>("input-new-lang-label");
    const project = state.getProject();
    const res = addLanguageTrack(project, codeInput.value, labelInput.value);
    if (!res.added) {
      state.setStatus(res.reason);
      return;
    }
    codeInput.value = "";
    labelInput.value = "";
    state.setActiveLang(res.lang);
    ports.onSaveProject(project);
    refreshSelectors();
    state.onChanged();
    state.setStatus(res.reason);
  });

  el("btn-save-snapshot").addEventListener("click", () => {
    const snaps = ports.captureSnapshot(state.getProject(), "Manual");
    renderSnapshotDropdown(snapshotSelect, snaps);
    state.setStatus(`Saved local backup snapshot (${snaps.length}/5 kept).`);
  });

  el("btn-restore-snapshot").addEventListener("click", () => {
    const id = snapshotSelect.value;
    if (!id) {
      state.setStatus("No saved snapshot selected.");
      return;
    }
    const restored = ports.restoreSnapshot(id);
    if (!restored) {
      state.setStatus("Selected snapshot was unavailable.");
      return;
    }
    state.setProject(restored);
    ports.onSaveProject(restored);
    refreshSelectors();
    state.onChanged();
    state.setStatus(`Restored snapshot "${restored.title}" locally.`);
  });

  renderSnapshotDropdown(snapshotSelect, ports.listSnapshots());
  refreshSelectors();
  return { refreshSelectors };
}
