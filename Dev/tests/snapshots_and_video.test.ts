// @module: descstudio.tests.snapshots_and_video
// @purpose: Unit tests for local backup snapshot ring buffer, deduplication, video file detection, and timecode formatting.
// @depends-on: vitest, descstudio.core.snapshots, descstudio.core.storage, descstudio.features.editor.videoSync
// @exports: none

import { describe, expect, it } from "vitest";
import { MAX_SNAPSHOTS, restoreSnapshotById, saveSnapshot } from "../src/core/snapshots";
import { createEmptyProject } from "../src/core/storage";
import { formatTimecode, isVideoFile } from "../src/features/editor/videoSync";

function createMemoryStorage(): Storage {
  const store = new Map<string, string>();
  return {
    get length() {
      return store.size;
    },
    clear: () => store.clear(),
    getItem: (k: string) => store.get(k) ?? null,
    key: (i: number) => Array.from(store.keys())[i] ?? null,
    removeItem: (k: string) => {
      store.delete(k);
    },
    setItem: (k: string, v: string) => {
      store.set(k, v);
    }
  };
}

describe("DescStudio backup snapshots & video sync helpers", () => {
  it("deduplicates unchanged consecutive snapshots, enforces 5-item cap, and restores cleanly", () => {
    const storage = createMemoryStorage();
    const base = createEmptyProject();
    base.title = "Snapshot Base";

    const first = saveSnapshot(storage, base, "Initial");
    expect(first).toHaveLength(1);

    const dup = saveSnapshot(storage, base, "Duplicate");
    expect(dup).toHaveLength(1);

    let lastId = first[0]!.id;
    for (let i = 1; i <= 6; i++) {
      const next = { ...base, title: `Revision ${i}` };
      const list = saveSnapshot(storage, next, `Step ${i}`);
      lastId = list[0]!.id;
    }

    const capped = saveSnapshot(storage, { ...base, title: "Final Revision" }, "Final");
    expect(capped).toHaveLength(MAX_SNAPSHOTS);
    expect(capped[0]!.project.title).toBe("Final Revision");

    const restored = restoreSnapshotById(storage, lastId);
    expect(restored?.title).toBe("Revision 6");
  });

  it("detects local video files and formats short and multi-hour timecodes", () => {
    expect(isVideoFile({ type: "video/mp4", name: "clip.mp4" })).toBe(true);
    expect(isVideoFile({ type: "", name: "workshop_demo.webm" })).toBe(true);
    expect(isVideoFile({ type: "audio/wav", name: "narration.wav" })).toBe(false);
    expect(formatTimecode(12.4)).toBe("00:12.4");
    expect(formatTimecode(3661.5)).toBe("01:01:01.5");
  });
});
