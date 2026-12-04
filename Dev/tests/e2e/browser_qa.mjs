// @module: descstudio.tests.e2e.browser_qa
// @purpose: Live Chrome browser E2E verification against built DescStudio bundle on 127.0.0.1 ephemeral port.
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
    const heading = await page.textContent("h1");
    if (heading !== "DescStudio") {
      throw new Error(`Unexpected H1: ${heading}`);
    }

    await page.click("#btn-load-demo");
    const gapsCount = Number(await page.textContent("#metric-gaps"));
    if (gapsCount < 3) {
      throw new Error(`Expected >= 3 detected silence gaps on demo track, got ${gapsCount}`);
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
    await cueText.blur();

    const warnings = Number(await page.textContent("#metric-warnings"));
    if (warnings < 1) {
      throw new Error(`Expected overflow warning >= 1 for long description in 1.5s gap, got ${warnings}`);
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

    const shotPath = path.join(ARTIFACT_DIR, "descstudio_qa.png");
    await page.screenshot({ path: shotPath, fullPage: false });

    if (consoleErrors.length > 0 || pageErrors.length > 0) {
      throw new Error(`Browser errors: console=${consoleErrors.join("; ")} page=${pageErrors.join("; ")}`);
    }
    console.log(JSON.stringify({ ok: true, gapsCount, cueCards, warnings, shotPath }));
  } finally {
    await browser.close();
    server.close();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
