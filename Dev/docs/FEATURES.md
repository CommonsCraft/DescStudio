# DescStudio — Feature Ledger & Code Map

**Synced Version:** `1.0.0` (`2026-12-13`)

| Feature | Status | Version Added | Primary Code Location | 1-Line Summary |
| :--- | :--- | :--- | :--- | :--- |
| Silence-Gap Detector & Demo WAV | Shipped | `0.1.0` | `Dev/src/features/audio/silenceDetector.ts` | RMS/dBFS silence window scanner + 24s synthetic demo WAV generator |
| Narration Loudness Normalization | Shipped | `1.0.0` | `Dev/src/features/audio/stemBuilder.ts` | Peak-safe `-16 dBFS` active-RMS normalization on recorded cue clips |
| Multi-Language AD Tracks | Shipped | `1.0.0` | `Dev/src/features/cues/langTracks.ts` | Shared-timestamp language tracks + multi-track `<track>` HTML + localized VTT/SRT |
| Inline `<video>` Frame Sync | Shipped | `0.3.0` | `Dev/src/features/editor/videoSync.ts` | Local `<video>` preview + timecode synced to waveform seek and `J/K/L` scrub |
| Auto-Backup Snapshots & Offline PWA | Shipped | `0.3.0` | `Dev/src/core/snapshots.ts` | 5-slot deduplicated `localStorage` snapshots + cache-first PWA service worker |
| Interactive Zoomed Waveform & J/K/L Scrub | Shipped | `0.2.0` | `Dev/src/features/editor/waveformView.ts` | `1x/2x/4x` canvas waveform with click-to-seek and keyboard transport scrub |
| Local Mic Capture & AD Stem WAV | Shipped | `0.2.0` | `Dev/src/features/audio/stemBuilder.ts` | In-memory mic clips + deterministic timing markers mixed into `*_ad_stem.wav` |
| AD Cue Overflow & Overlap Linter | Shipped | `0.1.0` | `Dev/src/features/cues/linter.ts` | Estimates speaking duration at WPM and checks overlaps/ranges per track |
| Debounced `aria-live` Status | Shipped | `0.2.0` | `Dev/src/features/editor/ariaAnnouncer.ts` | Persistent status live region with debounced metric/scrub updates |
| WebVTT / SRT / FFmpeg Exporters | Shipped | `0.1.0` | `Dev/src/features/export/vttExport.ts` | Emits localized WebVTT, SRT, multi-track HTML `<track>`, and FFmpeg ducking recipe |
| Local Synthetic Speech Preview | Shipped | `0.1.0` | `Dev/src/features/tts/localSpeech.ts` | Browser Web Speech synthesis preview with graceful fallback |
| Cross-Platform Batch Python CLI | Shipped | `1.0.0` | `Dev/cli/descstudio_batch.py` | Zero-dependency WAV scanner, `batch-export`, and `normalize-wav` CLI |
