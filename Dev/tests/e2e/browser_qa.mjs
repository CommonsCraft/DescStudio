// @module: descstudio.tests.e2e.browser_qa
// @purpose: Live Chrome browser E2E verification against built DescStudio v0.3.0 PWA bundle on 127.0.0.1.
// @depends-on: playwright-core, node:http, node:fs, node:path
// @exports: none

import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright-core";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const DEV_ROOT = path.resolve(HERE, "../..");
const DIST_DIR = path.join(DEV_ROOT, "dist");
const ARTIFACT_DIR = path.join(DEV_ROOT, "docs", "tests");

const MIME_MAP = {
  ".html": "text/html; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".webmanifest": "application/manifest+json; charset=utf-8",
  ".svg": "image/svg+xml"
};

function findChromePath() {
  const candidates = [
    process.env["CHROME_PATH"],
    "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
    "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe",
    "/usr/bin/chromium",
    "/usr/bin/google-chrome"
  ].filter(Boolean);
  for (const candidate of candidates) {
    if (candidate && fs.existsSync(candidate)) {
      return candidate;
    }
  }
  throw new Error("No Chromium/Chrome executable found for DescStudio browser QA.");
}

function startStaticServer(rootDir) {
  const server = http.createServer((req, res) => {
    const reqPath = (req.url || "/").split("?")[0] || "/";
    const relPath = reqPath === "/" ? "index.html" : reqPath.replace(/^\/+/, "");
    const target = path.resolve(rootDir, relPath);
    if (!target.startsWith(path.resolve(rootDir)) || !fs.existsSync(target)) {
      res.writeHead(404);
      res.end("Not Found");
      return;
    }
    const ext = path.extname(target);
    res.writeHead(200, { "Content-Type": MIME_MAP[ext] || "application/octet-stream" });
    fs.createReadStream(target).pipe(res);
  });

  return new Promise((resolve) => {
    server.listen(0, "127.0.0.1", () => {
      const addr = server.address();
      resolve({ server, port: addr.port });
    });
  });
}

async function main() {
  if (!fs.existsSync(path.join(DIST_DIR, "index.html"))) {
    throw new Error("Missing Dev/dist/index.html — run vite build before E2E QA.");
  }
  fs.mkdirSync(ARTIFACT_DIR, { recursive: true });

  const { server, port } = await startStaticServer(DIST_DIR);
  const browser = await chromium.launch({
    executablePath: findChromePath(),
    headless: false,
    args: ["--no-first-run", "--disable-gpu"]
  });

  const consoleErrors = [];
  const pageErrors = [];

  try {
    const context = await browser.newContext({
      viewport: { width: 1280, height: 860 },
      acceptDownloads: true
    });
    const page = await context.newPage();
    page.on("console", (msg) => {
      if (msg.type() === "error") consoleErrors.push(msg.text());
    });
    page.on("pageerror", (err) => pageErrors.push(String(err)));

    await page.goto(`http://127.0.0.1:${port}/`, { waitUntil: "networkidle" });
    await page.waitForSelector("h1");
    if ((await page.textContent("h1")) !== "DescStudio") {
      throw new Error("Unexpected DescStudio H1.");
    }

    const pwaStatus = await page.evaluate(async () => {
      const manRes = await fetch("./manifest.webmanifest");
      const swRes = await fetch("./sw.js");
      return { manifestOk: manRes.ok, swOk: swRes.ok };
    });
    if (!pwaStatus.manifestOk || !pwaStatus.swOk) {
      throw new Error(`PWA assets missing: ${JSON.stringify(pwaStatus)}`);
    }

    await page.fill("#input-title", "Clinic Orientation Clip");
    await page.click("#btn-save-snapshot");
    await page.fill("#input-title", "Temporary Unsaved Edit");
    await page.click("#btn-restore-snapshot");
    const restoredTitle = await page.inputValue("#input-title");
    if (restoredTitle !== "Clinic Orientation Clip") {
      throw new Error(`Expected snapshot restore title, got: ${restoredTitle}`);
    }

    await page.click("#btn-load-demo");
    const gapsCount = Number(await page.textContent("#metric-gaps"));
    if (gapsCount < 3) {
      throw new Error(`Expected >= 3 detected silence gaps on demo track, got ${gapsCount}`);
    }

    const width1x = await page.locator("#waveform-canvas").evaluate((el) => el.width);
    await page.click("#btn-zoom-2x");
    const width2x = await page.locator("#waveform-canvas").evaluate((el) => el.width);
    if (width2x <= width1x) {
      throw new Error(`Expected zoomed waveform width > ${width1x}, got ${width2x}`);
    }

    await page.click("h1");
    await page.keyboard.press("l");
    await page.waitForTimeout(420);
    const playheadTime = await page.locator("#audio-player").evaluate((el) => el.currentTime);
    const timecodeText = (await page.textContent("#video-timecode")) || "";
    if (playheadTime < 0.9 || timecodeText === "00:00.0") {
      throw new Error(`Expected scrub 'l' >= 0.9s, got ${playheadTime} / ${timecodeText}`);
    }

    await page.click("#btn-add-cue");
    const cueCards = await page.locator(".cue-card").count();
    if (cueCards < 1) {
      throw new Error("Expected at least 1 cue card after clicking + Add AD Cue.");
    }

    const endInput = page.locator('[data-cue-action="end"]').first();
    const startVal = Number(await page.locator('[data-cue-action="start"]').first().inputValue());
    await endInput.fill(String(startVal + 1.5));
    await endInput.dispatchEvent("change");

    const cueText = page.locator('[data-cue-action="text"]').first();
    await cueText.fill(
      "A technician walks across the sunlit workshop floor carrying a brass oscilloscope toward the workbench."
    );
    await page.waitForTimeout(420);
    await cueText.blur();

    const warnings = Number(await page.textContent("#metric-warnings"));
    if (warnings < 1) {
      throw new Error(`Expected overflow warning >= 1, got ${warnings}`);
    }

    const [vttDownload] = await Promise.all([
      page.waitForEvent("download"),
      page.click("#btn-export-vtt")
    ]);
    const vttPath = path.join(ARTIFACT_DIR, "exported_descriptions.vtt");
    await vttDownload.saveAs(vttPath);
    const vttContent = fs.readFileSync(vttPath, "utf8");
    if (!vttContent.startsWith("WEBVTT") || !vttContent.includes("CommonsCraft DescStudio")) {
      throw new Error("Exported WebVTT missing header or CommonsCraft DescStudio notice.");
    }

    const [wavDownload] = await Promise.all([
      page.waitForEvent("download"),
      page.click("#btn-export-wav")
    ]);
    const wavPath = path.join(ARTIFACT_DIR, "exported_ad_stem.wav");
    await wavDownload.saveAs(wavPath);
    const wavBytes = fs.readFileSync(wavPath);
    if (
      wavBytes.subarray(0, 4).toString("ascii") !== "RIFF" ||
      wavBytes.subarray(8, 12).toString("ascii") !== "WAVE"
    ) {
      throw new Error("Exported AD stem WAV missing RIFF/WAVE header.");
    }

    const [jsonDownload] = await Promise.all([
      page.waitForEvent("download"),
      page.click("#btn-export-json")
    ]);
    const jsonPath = path.join(ARTIFACT_DIR, "exported_project.descstudio.json");
    await jsonDownload.saveAs(jsonPath);
    const parsed = JSON.parse(fs.readFileSync(jsonPath, "utf8"));
    if (!Array.isArray(parsed.cues) || parsed.cues.length < 1) {
      throw new Error("Exported JSON missing cues array.");
    }

    await page.fill("#input-new-lang-code", "es");
    await page.fill("#input-new-lang-label", "Spanish");
    await page.click("#btn-add-lang");
    const trackSnippet = (await page.textContent("#html-track-snippet")) || "";
    if (!trackSnippet.includes('srclang="es"') || !trackSnippet.includes('srclang="en"')) {
      throw new Error(`Expected multi-language HTML <track> snippet, got: ${trackSnippet}`);
    }
    const esCueText = page.locator('[data-cue-action="text"]').first();
    await esCueText.fill("Un tecnico camina por el taller.");
    await page.waitForTimeout(380);
    const [esVttDownload] = await Promise.all([
      page.waitForEvent("download"),
      page.click("#btn-export-vtt")
    ]);
    const esVttPath = path.join(ARTIFACT_DIR, "exported_descriptions_es.vtt");
    await esVttDownload.saveAs(esVttPath);
    const esVttText = fs.readFileSync(esVttPath, "utf8");
    if (!esVttText.includes("Un tecnico camina") || !esVttText.includes("Language: es")) {
      throw new Error(`Expected Spanish WebVTT export, got: ${esVttText}`);
    }
    await page.selectOption("#select-ad-lang", "en");
    await page.click("#opt-normalize-ad");
    await page.click("#opt-normalize-ad");

    const shotPath = path.join(ARTIFACT_DIR, "descstudio_qa.png");
    await page.screenshot({ path: shotPath, fullPage: false });

    if (consoleErrors.length > 0 || pageErrors.length > 0) {
      throw new Error(
        `Browser errors: console=${consoleErrors.join("; ")} page=${pageErrors.join("; ")}`
      );
    }
    console.log(
      JSON.stringify({
        ok: true,
        gapsCount,
        width1x,
        width2x,
        cueCards,
        warnings,
        timecodeText,
        pwaStatus,
        shotPath
      })
    );
  } finally {
    await browser.close();
    server.close();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
