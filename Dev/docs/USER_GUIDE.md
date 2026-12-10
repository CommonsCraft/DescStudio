# DescStudio — User Guide

1. Open DescStudio in any modern browser (offline or at `https://commonscraft.org/apps/descstudio/`).
2. Load a local audio or video file (videos show an inline frame-synced preview automatically), or click **Load Demo Track** to inspect a sample dialogue track and its waveform.
3. Zoom the waveform (`1x`, `2x`, `4x`), click anywhere on the waveform to seek, use `J` (`-1s`), `K` (`Play/Pause`), `L` (`+1s`), and `Shift+J/L` (`±0.25s`), and use **Save Snapshot** / **Restore Snapshot** to jump back to local revisions.
4. Click any green silence gap on the timeline (or **+ Add AD Cue**) to start an Audio Description cue.
5. Optionally click **Record Mic** on a cue to capture local in-memory narration, or click **Preview TTS** for synthetic speech preview.
6. Click **Export WebVTT**, **Export AD Stem WAV**, **Export SRT**, or **Save JSON**, and copy the `<track>` or local FFmpeg auto-ducking command.
