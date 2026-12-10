// @module: descstudio.core.snapshots
// @purpose: Local rolling auto-backup snapshot ring buffer (max 5) in localStorage for DescStudio projects.
// @depends-on: descstudio.core.types, descstudio.core.storage
// @exports: SNAPSHOTS_KEY, MAX_SNAPSHOTS, ProjectSnapshot, loadSnapshots, saveSnapshot, restoreSnapshotById

import { sanitizeProject } from "./storage";
import type { DescProject } from "./types";

export const SNAPSHOTS_KEY = "commonscraft.descstudio.snapshots.v1";
export const MAX_SNAPSHOTS = 5;

export interface ProjectSnapshot {
  id: string;
  savedAtIso: string;
  label: string;
  project: DescProject;
}

function projectSignature(project: DescProject): string {
  return JSON.stringify({
    title: project.title,
    mediaName: project.mediaName,
    cues: project.cues,
    gaps: project.gaps
  });
}

export function loadSnapshots(storage: Storage | null): ProjectSnapshot[] {
  if (!storage) return [];
  try {
    const raw = storage.getItem(SNAPSHOTS_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter(
        (item): item is Record<string, unknown> =>
          typeof item === "object" && item !== null && "project" in item
      )
      .slice(0, MAX_SNAPSHOTS)
      .map((item, idx) => ({
        id: typeof item["id"] === "string" && item["id"] ? item["id"] : `snap-${idx + 1}`,
        savedAtIso:
          typeof item["savedAtIso"] === "string" && item["savedAtIso"]
            ? item["savedAtIso"]
            : new Date().toISOString(),
        label:
          typeof item["label"] === "string" && item["label"]
            ? item["label"]
            : `Snapshot ${idx + 1}`,
        project: sanitizeProject(item["project"])
      }));
  } catch {
    return [];
  }
}

export function saveSnapshot(
  storage: Storage | null,
  project: DescProject,
  label = "Auto-backup"
): ProjectSnapshot[] {
  const existing = loadSnapshots(storage);
  const cleanProj = sanitizeProject(project);
  const sig = projectSignature(cleanProj);
  if (existing.length > 0 && projectSignature(existing[0]!.project) === sig) {
    return existing;
  }

  const next: ProjectSnapshot = {
    id: `snap-${Date.now().toString(36)}-${Math.floor(Math.random() * 1000)}`,
    savedAtIso: new Date().toISOString(),
    label: `${label} (${cleanProj.cues.length} cues)`,
    project: cleanProj
  };
  const updated = [next, ...existing].slice(0, MAX_SNAPSHOTS);
  if (storage) {
    try {
      storage.setItem(SNAPSHOTS_KEY, JSON.stringify(updated));
    } catch {
      return existing;
    }
  }
  return updated;
}

export function restoreSnapshotById(storage: Storage | null, id: string): DescProject | null {
  const found = loadSnapshots(storage).find((snap) => snap.id === id);
  return found ? sanitizeProject(found.project) : null;
}
