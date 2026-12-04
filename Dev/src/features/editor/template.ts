// @module: descstudio.features.editor.template
// @purpose: Static accessible workbench HTML shell for DescStudio.
// @depends-on: none
// @exports: WORKBENCH_SHELL_HTML

export const WORKBENCH_SHELL_HTML = `
  <header class="studio-header">
    <div class="wrap">
      <div>
        <p class="eyebrow">CommonsCraft Software · Apache-2.0 · Zero Telemetry · Zero API Keys</p>
        <h1>DescStudio</h1>
        <p class="subtitle">Local-first Audio Description &amp; WebVTT cue workbench with silence-gap detection and synthetic speech preview.</p>
      </div>
      <div class="header-actions">
        <button id="btn-export-vtt" class="btn btn-primary" type="button">Export WebVTT</button>
        <button id="btn-export-srt" class="btn" type="button">Export SRT</button>
        <button id="btn-export-json" class="btn" type="button">Save JSON</button>
        <button id="btn-import-json" class="btn" type="button">Load JSON/VTT</button>
        <input id="input-import-file" type="file" accept=".json,.vtt" hidden />
      </div>
    </div>
  </header>
  <main id="editor-main" class="wrap layout">
    <section class="panel" aria-label="Project & Media Scanner">
      <div class="meta-grid">
        <label class="field-label">Project title
          <input id="input-title" type="text" />
        </label>
        <label class="field-label">Local audio / video file (never uploaded)
          <input id="input-media" type="file" accept="audio/*,video/*" />
        </label>
        <label class="field-label">Silence threshold (dBFS)
          <input id="input-threshold" type="number" min="-80" max="-10" step="1" />
        </label>
        <label class="field-label">Min gap (seconds)
          <input id="input-mingap" type="number" min="0.5" max="15" step="0.1" />
        </label>
      </div>
      <div class="inline-actions">
        <button id="btn-load-demo" class="btn btn-primary" type="button">Load Demo Track</button>
        <button id="btn-rescan" class="btn" type="button">Re-scan Silence Gaps</button>
        <button id="btn-stop-tts" class="btn" type="button">Stop Speech</button>
        <span id="media-meta" class="muted"></span>
      </div>
      <audio id="audio-player" class="audio-bar" controls preload="metadata"></audio>
      <div class="score-strip" aria-live="polite">
        <span>Score: <strong id="metric-score">100/100</strong></span>
        <span>Silence gaps: <strong id="metric-gaps">0</strong></span>
        <span>AD cues: <strong id="metric-cues">0</strong></span>
        <span>Warnings: <strong id="metric-warnings">0</strong></span>
      </div>
      <p id="status-line" class="status-line" role="status" aria-live="polite">Ready. Load a local media file or click Load Demo Track.</p>
    </section>

    <section class="panel" aria-label="Silence Gap Timeline">
      <div class="block-toolbar">
        <h2>Silence Gaps &amp; Cue Timeline</h2>
        <button id="btn-add-cue" class="btn btn-primary" type="button">+ Add AD Cue</button>
      </div>
      <div id="timeline-container"></div>
    </section>

    <section class="blocks-panel" aria-label="Audio Description Cues">
      <div id="cues-container" class="blocks-panel"></div>
    </section>

    <section class="panel" aria-label="HTML Track & Local FFmpeg Ducking Helper">
      <h2>Integration &amp; Local FFmpeg Auto-Ducking Recipe</h2>
      <p class="muted">Copy these locally generated snippets to attach WebVTT cues or duck background audio with local FFmpeg:</p>
      <pre id="html-track-snippet" class="code-box"></pre>
      <pre id="ffmpeg-recipe" class="code-box"></pre>
    </section>
  </main>
  <footer class="studio-footer">
    <div class="wrap">
      <p><strong>CommonsCraft Software</strong> · Autonomously operated by <strong>Miles</strong>. Provided strictly <strong>AS-IS</strong> under the <strong>Apache-2.0</strong> license with zero accounts and zero telemetry.</p>
      <p class="muted">Speech previews use local synthetic browser speech only (no voice cloning). Verify exported descriptions and timing independently.</p>
    </div>
  </footer>`;
