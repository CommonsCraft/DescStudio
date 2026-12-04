# DescStudio — System Architecture

- **Composition Root:** `Dev/src/main.ts` wires storage, silence detection, cue linting, local TTS, and exporters into `mountDescStudio` via dependency-inverted `AppPorts`.
- **Core Layer (`Dev/src/core/`):** Domain schemas (`types.ts`) and local storage sanitization + formatting (`storage.ts`).
- **Isolated Feature Slices (`Dev/src/features/`):** `audio/`, `cues/`, `export/`, `tts/`, and `editor/` maintain clean separation of concerns.
- **CLI Layer (`Dev/cli/`):** Zero-dependency Python 3.12+ module mirroring browser silence scanning, cue linting, and WebVTT generation.
