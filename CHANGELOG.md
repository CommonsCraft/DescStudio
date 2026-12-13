# Changelog

All notable changes to DescStudio are documented in this file.

## [Unreleased]

## [1.0.0] - 2026-12-13

### Added
- **Local AD Narration Loudness Normalization (`stemBuilder.ts`):** RMS-based `-16 dBFS` gain normalization with `0.92` peak-safe ceiling applied to recorded AD narration clips (`#opt-normalize-ad` toggle).
- **Multi-Language AD Track Helpers (`langTracks.ts`):** Add and switch alternate language tracks sharing exact cue timestamps, emit multi-track HTML `<track>` snippets, and export localized `.vtt` / `.srt` files.
- **Batch CLI Export & WAV Normalizer (`descstudio_batch.py`, `descstudio_cli.py`):** Added `batch-export --formats vtt,srt --all-langs` with `batch_manifest.json` and `normalize-wav` commands.

### Changed
- **Workspace Hygiene (`/clean` -- 2026-12-13)**: purged 13.89 KB of disposable caches; created version snapshot DescStudio-v0.3.0-2026-12-13.7z.
## [0.3.0] - 2026-12-10

### Added
- Inline `<video>` visual preview frame sync (`videoSync.ts`) with live timecode readout synced to `J`/`K`/`L` scrubbing and waveform seek.
- Local rolling auto-backup snapshot history (`snapshots.ts`, up to 5 deduplicated snapshots in `localStorage`) with manual save and one-click restore.
- Offline PWA manifest (`manifest.webmanifest`), vector icon (`icon.svg`), and cache-first service worker (`sw.js`).

## [0.2.0] - 2026-12-07

### Added
- Interactive zoomed canvas waveform (`1x`, `2x`, `4x`) with click-to-seek and live playhead tracking (`waveformView.ts`).
- `J` / `K` / `L` keyboard transport scrubbing (`±1.0s` and `Shift+J/L` `±0.25s` fine step).
- Optional local in-memory per-cue microphone narration capture (`micRecorder.ts`) and `Export AD Stem WAV` (`stemBuilder.ts`) pairing recorded clips or timing markers for local FFmpeg auto-ducking.
- Persistent debounced `aria-live` status announcements (`ariaAnnouncer.ts`).

### Changed
- Routine workspace hygiene (`2026-12-06`): purged 13.89 KB of disposable caches.

## [0.1.0] - 2026-12-04

### Added
- Initial vertical slice: silence-gap detector, 24s synthetic demo WAV generator, WPM overflow/overlap linter, WebVTT/SRT export, local synthetic speech preview, FFmpeg auto-ducking helper, and Python 3.12+ CLI.
