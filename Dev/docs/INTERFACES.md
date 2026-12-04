# DescStudio — Interfaces & Schemas

## `.descstudio.json` Project Schema (`schemaVersion: 1`)
- `schemaVersion`: integer (`1`)
- `title`, `mediaName`, `updatedAtIso`: strings
- `durationSec`: number
- `config`: `{ thresholdDb, minGapSec, frameMs, speechWpm }`
- `gaps`: array of `{ id, startSec, endSec, durationSec, averageDb }`
- `cues`: array of `{ id, startSec, endSec, text, matchedGapId? }`

## CLI Interface (`Dev/cli/descstudio_cli.py`)
- `python3 Dev/cli/descstudio_cli.py scan-wav <file.wav> [--threshold-db -38] [--min-gap 1.5] [--json]`
- `python3 Dev/cli/descstudio_cli.py lint <project.descstudio.json> [--wpm 150] [--strict] [--export-vtt out.vtt] [--json]`
