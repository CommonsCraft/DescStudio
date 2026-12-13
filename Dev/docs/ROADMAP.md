# DescStudio — Roadmap & Milestones

**Current Active Version:** `1.0.0`
**Next In-Dev Target:** `2.0.0` *(future expansion horizon)*
**Last Updated:** `2026-12-13`

## 1. North Star Goal
Maintain `v1.0.0` as an everyday, zero-API-key Audio Description workbench for independent video creators, teachers, and public organizations, evaluating community requests for `v2.0.0`.

## 2. Completed `1.0.0` Milestones
- [x] Add optional offline PWA install manifest + local project auto-backup snapshots (`0.3.0`).
- [x] Add inline `<video>` visual preview frame sync alongside the zoomed waveform (`0.3.0`).
- [x] Complete `v1.0.0` local narration loudness normalization, multi-language AD track helpers, and batch CLI export (`1.0.0`).

## 3. Future `2.0.0` Horizon
- [ ] Optional local WebCodecs / side-by-side chapter marker import and automated scene-cut hints.

## 4. Release History
- `1.0.0` (`2026-12-13`) — Local narration loudness normalization (`-16 dBFS`), multi-language AD track editor/export, and CLI `batch-export` + `normalize-wav`.
- `0.3.0` (`2026-12-10`) — Inline `<video>` frame sync + timecode readout, local 5-slot rolling auto-backup snapshots, and offline PWA manifest/service worker.
- `0.2.0` (`2026-12-07`) — Interactive `1x/2x/4x` waveform canvas with click-to-seek, `J/K/L` scrubbing, optional local mic narration capture, combined `*_ad_stem.wav` export, and debounced persistent `aria-live` status updates.
- `0.1.0` (`2026-12-04`) — Shipped vertical slice: silence-gap scanner, AD cue overflow linter, synthetic TTS preview, WebVTT/SRT export, FFmpeg recipe, and Python CLI.
