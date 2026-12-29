#!/usr/bin/env node
/**
 * L-MPV Enhanced — 4K/HiDPI Silent Release Tour Video Generator
 *
 * Generates a razor-sharp, silent H.264 MP4 changelog video suitable for
 * WebView2 / Windows playback and GitHub Release attachments.
 *
 * Modes:
 *   - playwright: Renders crisp HTML/CSS slides at 1920x1080 @ 2x HiDPI (3840x2160)
 *                 and encodes PNG frames via bundled FFmpeg.
 *   - ffmpeg:     Standalone fallback using FFmpeg lavfi + drawbox + drawtext
 *                 (textfile-based to avoid escaping issues on Windows).
 *
 * Usage:
 *   node scripts/record-release-tour.mjs
 *   node scripts/record-release-tour.mjs --mode=ffmpeg --preset=medium
 *   node scripts/record-release-tour.mjs --width=1920 --height=1080 --out=dist-tour/preview.mp4
 *   node scripts/record-release-tour.mjs --check
 */

import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";

const require = createRequire(import.meta.url);
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const REPO_ROOT = path.resolve(__dirname, "..");

const DEFAULT_VERSION = "1.1.0";
const DEFAULT_WIDTH = 3840;
const DEFAULT_HEIGHT = 2160;
const DEFAULT_FPS = 30;
const DEFAULT_CRF = 17;
const DEFAULT_PRESET = "slow";
const DEFAULT_SLIDE_SECONDS = 4.5;

const SLIDES = [
  {
    id: "01-title",
    kind: "hero",
    badge: "RELEASE TOUR  ·  4K SILENT",
    title: "L-MPV Enhanced v1.1.0",
    subtitle: "What's New in This Release",
    bullets: [
      "Flattened Video & Video FX menus",
      "HDR Auto-Detect, GLSL Shaders & Anime4K",
      "Audio badges, scrollbars, gain fix & CLI launcher",
    ],
    accent: "#38bdf8",
    duration: 4.0,
  },
  {
    id: "02-menus",
    kind: "feature",
    index: "01 / 07",
    badge: "CONTEXT MENU",
    title: "Single-Level Video & Video FX",
    subtitle: "Flattened menus for instant one-click access",
    bullets: [
      "Video and Video FX now live at the top level",
      "Removed nested submenu hops for common adjustments",
      "Audio track menu opens directly and auto-closes on pick",
    ],
    accent: "#38bdf8",
    duration: DEFAULT_SLIDE_SECONDS,
  },
  {
    id: "03-hdr",
    kind: "feature",
    index: "02 / 07",
    badge: "DISPLAY & COLOR",
    title: "Video / HDR Settings & Auto-Detect",
    subtitle: "Automatic Windows display & HDR detection",
    bullets: [
      "Detects connected display HDR capabilities automatically",
      "Clean Video / HDR settings tab for quick tuning",
      "Matches SDR and HDR playback paths cleanly",
    ],
    accent: "#f59e0b",
    duration: DEFAULT_SLIDE_SECONDS,
  },
  {
    id: "04-shaders",
    kind: "feature",
    index: "03 / 07",
    badge: "UPSCALING & FX",
    title: "GLSL Shaders & Anime4K Presets",
    subtitle: "Crisp GPU shader pipelines in a single click",
    bullets: [
      "Switch GLSL shaders and chains straight from Video FX",
      "Built-in Anime4K upscaling presets ready out of the box",
      "Clear inline tooltips explain every shader preset",
    ],
    accent: "#a78bfa",
    duration: DEFAULT_SLIDE_SECONDS,
  },
  {
    id: "05-audio-badges",
    kind: "feature",
    index: "04 / 07",
    badge: "SPATIAL AUDIO",
    title: "Multi-Audio Codec Badges",
    subtitle: "Instant format and channel clarity",
    bullets: [
      "Displays Atmos, TrueHD, DTS:X, Auro-3D & channel badges",
      "Clean track labels across popovers and Media Info",
      "Direct-open Audio menu for fast track switching",
    ],
    accent: "#34d399",
    duration: DEFAULT_SLIDE_SECONDS,
  },
  {
    id: "06-scrollbars",
    kind: "feature",
    index: "05 / 07",
    badge: "USABILITY",
    title: "Visible Scrollbars",
    subtitle: "High-contrast navigation where content overflows",
    bullets: [
      "Clear, always-legible scrollbars across Settings panels",
      "Easier scanning through long playlists and track lists",
      "Consistent dark-theme contrast without visual clutter",
    ],
    accent: "#60a5fa",
    duration: 4.0,
  },
  {
    id: "07-audio-gain",
    kind: "feature",
    index: "06 / 07",
    badge: "STABILITY",
    title: "Audio Gain Fix",
    subtitle: "Consistent volume across switches and filters",
    bullets: [
      "Fixed unexpected volume/gain jumps during playback",
      "Stable levels across audio track and filter changes",
      "Clean handoff between decoded PCM and filter states",
    ],
    accent: "#fb7185",
    duration: 4.0,
  },
  {
    id: "08-cli",
    kind: "feature",
    index: "07 / 07",
    badge: "WORKFLOW",
    title: "CLI Launcher",
    subtitle: "Open files, streams, and flags from your terminal",
    bullets: [
      "Launch local media, playlists, or URLs directly",
      "Reliable startup forwarding and argument handling",
      "Built for power users, scripts, and file associations",
    ],
    accent: "#2dd4bf",
    duration: 4.0,
  },
  {
    id: "09-end",
    kind: "end",
    badge: "AVAILABLE NOW",
    title: "L-MPV Enhanced v1.1.0",
    subtitle: "Modern & Portable Spatial Media Player",
    bullets: [
      "github.com/vamsihyperion/L-MPV-Enhanced",
      "Replay this tour anytime from Settings -> System",
    ],
    accent: "#38bdf8",
    duration: 4.0,
  },
];

function parseArgs(argv) {
  const opts = {
    version: DEFAULT_VERSION,
    width: DEFAULT_WIDTH,
    height: DEFAULT_HEIGHT,
    fps: DEFAULT_FPS,
    crf: DEFAULT_CRF,
    preset: DEFAULT_PRESET,
    mode: "auto", // auto | playwright | ffmpeg
    out: "",
    checkOnly: false,
    keepTemp: false,
  };

  for (const arg of argv) {
    if (arg === "--check") {
      opts.checkOnly = true;
    } else if (arg === "--keep-temp") {
      opts.keepTemp = true;
    } else if (arg.startsWith("--version=")) {
      opts.version = arg.slice("--version=".length).replace(/^v/, "");
    } else if (arg.startsWith("--width=")) {
      opts.width = Number.parseInt(arg.slice("--width=".length), 10);
    } else if (arg.startsWith("--height=")) {
      opts.height = Number.parseInt(arg.slice("--height=".length), 10);
    } else if (arg.startsWith("--fps=")) {
      opts.fps = Number.parseInt(arg.slice("--fps=".length), 10);
    } else if (arg.startsWith("--crf=")) {
      opts.crf = Number.parseInt(arg.slice("--crf=".length), 10);
    } else if (arg.startsWith("--preset=")) {
      opts.preset = arg.slice("--preset=".length);
    } else if (arg.startsWith("--mode=")) {
      opts.mode = arg.slice("--mode=".length).toLowerCase();
    } else if (arg.startsWith("--out=")) {
      opts.out = arg.slice("--out=".length);
    } else if (arg === "--help" || arg === "-h") {
      printHelp();
      process.exit(0);
    } else {
      throw new Error(`Unknown argument: ${arg}`);
    }
  }

  if (!opts.out) {
    opts.out = path.join(
      REPO_ROOT,
      "dist-tour",
      `whats-new-v${opts.version}.mp4`
    );
  } else if (!path.isAbsolute(opts.out)) {
    opts.out = path.resolve(REPO_ROOT, opts.out);
  }

  if (!["auto", "playwright", "ffmpeg"].includes(opts.mode)) {
    throw new Error(`Invalid --mode=${opts.mode} (use auto|playwright|ffmpeg)`);
  }
  if (!Number.isFinite(opts.width) || opts.width < 320 || opts.width % 2 !== 0) {
    throw new Error(`Invalid --width=${opts.width} (must be even integer >= 320)`);
  }
  if (!Number.isFinite(opts.height) || opts.height < 180 || opts.height % 2 !== 0) {
    throw new Error(`Invalid --height=${opts.height} (must be even integer >= 180)`);
  }

  return opts;
}

function printHelp() {
  console.log(`Usage: node scripts/record-release-tour.mjs [options]

Options:
  --mode=auto|playwright|ffmpeg   Renderer backend (default: auto)
  --version=1.1.0                 Release version label & default output name
  --out=dist-tour/whats-new-v1.1.0.mp4
  --width=3840 --height=2160      Output resolution (default: 4K 3840x2160)
  --fps=30                        Output frame rate (default: 30)
  --crf=17                        H.264 CRF quality (default: 17)
  --preset=slow                   x264 preset (default: slow)
  --check                         Print FFmpeg/Playwright availability and exit
  --keep-temp                     Keep temporary working directory
`);
}

function findFfmpeg() {
  const bundled = path.join(REPO_ROOT, "src-tauri", "binaries", "ffmpeg.exe");
  const candidates = [
    bundled,
    path.join(REPO_ROOT, "L-MPV-v2.8.6-portable", "ffmpeg.exe"),
    "ffmpeg",
  ];

  for (const candidate of candidates) {
    const isFile = path.isAbsolute(candidate);
    if (isFile && !fs.existsSync(candidate)) continue;
    const probe = spawnSync(candidate, ["-version"], {
      encoding: "utf8",
      windowsHide: true,
    });
    if (probe.status === 0) {
      const firstLine = (probe.stdout || "").split(/\r?\n/)[0]?.trim() || "";
      return { path: candidate, bundled: candidate === bundled, version: firstLine };
    }
  }
  return null;
}

function detectPlaywright() {
  for (const pkg of ["playwright", "playwright-core"]) {
    try {
      const resolved = require.resolve(pkg, { paths: [REPO_ROOT] });
      return { packageName: pkg, resolvedPath: resolved };
    } catch {
      // continue
    }
  }
  return null;
}

function findSystemFonts() {
  const winFonts = "C:\\Windows\\Fonts";
  const pick = (names) => {
    for (const name of names) {
      const full = path.join(winFonts, name);
      if (fs.existsSync(full)) return full;
    }
    return null;
  };
  return {
    bold: pick(["segoeuib.ttf", "arialbd.ttf", "calibrib.ttf"]),
    regular: pick(["segoeui.ttf", "arial.ttf", "calibri.ttf"]),
    mono: pick(["consola.ttf", "cour.ttf", "lucon.ttf"]),
  };
}

/**
 * Escapes a Windows or POSIX file path for use inside an FFmpeg filter option
 * value such as drawtext=fontfile='...':textfile='...'.
 */
function escapeFilterPath(filePath) {
  return filePath
    .replace(/\\/g, "/")
    .replace(/:/g, "\\:")
    .replace(/'/g, "\\'");
}

function hexToFfmpegColor(hex, alpha = 1) {
  const clean = hex.startsWith("#") ? hex : `#${hex}`;
  return alpha >= 1 ? `0x${clean.slice(1)}` : `0x${clean.slice(1)}@${alpha.toFixed(2)}`;
}

function runChecked(exe, args, label) {
  const res = spawnSync(exe, args, {
    stdio: ["ignore", "pipe", "pipe"],
    encoding: "utf8",
    windowsHide: true,
    maxBuffer: 10 * 1024 * 1024,
  });
  if (res.status !== 0) {
    const tail = (res.stderr || res.stdout || "").split(/\r?\n/).slice(-25).join("\n");
    throw new Error(`${label} failed (exit ${res.status}):\n${tail}`);
  }
}

function escapeHtml(value) {
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function buildSlideHtml(slide, version) {
  const title = slide.title.replace(/1\.0\.4/g, version);
  const bulletsHtml = slide.bullets
    .map(
      (b) => `
      <li>
        <span class="dot" style="background:${slide.accent};box-shadow:0 0 18px ${slide.accent}66;"></span>
        <span>${escapeHtml(b)}</span>
      </li>`
    )
    .join("");

  const isHeroOrEnd = slide.kind === "hero" || slide.kind === "end";

  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<style>
  * { box-sizing: border-box; margin: 0; padding: 0; }
  html, body {
    width: 1920px;
    height: 1080px;
    overflow: hidden;
    background: #07090f;
    color: #f8fafc;
    font-family: "Segoe UI", system-ui, -apple-system, sans-serif;
    -webkit-font-smoothing: antialiased;
  }
  .frame {
    position: relative;
    width: 1920px;
    height: 1080px;
    padding: 88px 116px;
    display: flex;
    flex-direction: column;
    justify-content: center;
    background:
      radial-gradient(circle at 14% 18%, ${slide.accent}22 0%, transparent 42%),
      radial-gradient(circle at 86% 84%, ${slide.accent}14 0%, transparent 40%),
      linear-gradient(155deg, #0b1020 0%, #07090f 55%, #05070c 100%);
  }
  .topbar {
    position: absolute;
    top: 0;
    left: 0;
    right: 0;
    height: 6px;
    background: linear-gradient(90deg, ${slide.accent}, transparent 72%);
  }
  .meta {
    display: flex;
    align-items: center;
    justify-content: space-between;
    margin-bottom: 34px;
  }
  .badge {
    display: inline-flex;
    align-items: center;
    padding: 10px 22px;
    border-radius: 999px;
    border: 1px solid ${slide.accent}66;
    background: ${slide.accent}1a;
    color: ${slide.accent};
    font-family: Consolas, ui-monospace, monospace;
    font-size: 21px;
    font-weight: 600;
    letter-spacing: 0.14em;
  }
  .index {
    color: #94a3b8;
    font-family: Consolas, ui-monospace, monospace;
    font-size: 22px;
    letter-spacing: 0.1em;
  }
  .card {
    background: rgba(15, 23, 42, 0.56);
    border: 1px solid rgba(148, 163, 184, 0.18);
    border-left: 6px solid ${slide.accent};
    border-radius: 26px;
    padding: ${isHeroOrEnd ? "72px 84px" : "60px 72px"};
    box-shadow: 0 32px 96px rgba(0, 0, 0, 0.52);
  }
  h1 {
    font-size: ${isHeroOrEnd ? "84px" : "66px"};
    line-height: 1.08;
    font-weight: 700;
    letter-spacing: -0.02em;
    color: #f8fafc;
    margin-bottom: 20px;
  }
  .subtitle {
    font-size: ${isHeroOrEnd ? "34px" : "30px"};
    line-height: 1.35;
    color: #cbd5e1;
    margin-bottom: 42px;
    font-weight: 400;
  }
  ul {
    list-style: none;
    display: grid;
    gap: 22px;
  }
  li {
    display: flex;
    align-items: center;
    gap: 22px;
    font-size: 28px;
    line-height: 1.35;
    color: #e2e8f0;
  }
  .dot {
    width: 14px;
    height: 14px;
    border-radius: 50%;
    flex: 0 0 auto;
  }
  .footer {
    position: absolute;
    bottom: 54px;
    left: 116px;
    right: 116px;
    display: flex;
    justify-content: space-between;
    align-items: center;
    color: #64748b;
    font-family: Consolas, ui-monospace, monospace;
    font-size: 20px;
  }
</style>
</head>
<body>
  <div class="frame">
    <div class="topbar"></div>
    <div class="meta">
      <div class="badge">${escapeHtml(slide.badge)}</div>
      ${slide.index ? `<div class="index">${escapeHtml(slide.index)}</div>` : `<div class="index">v${escapeHtml(version)}</div>`}
    </div>
    <div class="card">
      <h1>${escapeHtml(title)}</h1>
      <div class="subtitle">${escapeHtml(slide.subtitle)}</div>
      <ul>${bulletsHtml}</ul>
    </div>
    <div class="footer">
      <span>L-MPV Enhanced v${escapeHtml(version)}</span>
      <span>3840x2160 HiDPI · Silent H.264</span>
    </div>
  </div>
</body>
</html>`;
}

function encodeSlideFromPng(ffmpegPath, pngPath, outClip, duration, opts) {
  const fade = 0.45;
  const fadeOutStart = Math.max(0, duration - fade).toFixed(2);
  const vf = [
    `scale=${opts.width}:${opts.height}:flags=lanczos`,
    `fade=t=in:st=0:d=${fade}`,
    `fade=t=out:st=${fadeOutStart}:d=${fade}`,
    "format=yuv420p",
  ].join(",");

  runChecked(
    ffmpegPath,
    [
      "-y",
      "-loop",
      "1",
      "-t",
      String(duration),
      "-framerate",
      String(opts.fps),
      "-i",
      pngPath,
      "-vf",
      vf,
      "-c:v",
      "libx264",
      "-preset",
      opts.preset,
      "-crf",
      String(opts.crf),
      "-pix_fmt",
      "yuv420p",
      "-an",
      outClip,
    ],
    `Encode slide ${path.basename(outClip)}`
  );
}

function concatClips(ffmpegPath, clipPaths, outPath) {
  const listPath = path.join(path.dirname(clipPaths[0]), "concat.txt");
  const contents = clipPaths
    .map((p) => `file '${p.replace(/\\/g, "/").replace(/'/g, "'\\''")}'`)
    .join("\n");
  fs.writeFileSync(listPath, contents, "utf8");

  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  runChecked(
    ffmpegPath,
    [
      "-y",
      "-f",
      "concat",
      "-safe",
      "0",
      "-i",
      listPath,
      "-c",
      "copy",
      "-movflags",
      "+faststart",
      "-an",
      outPath,
    ],
    "Concatenate tour clips"
  );
}

async function renderWithPlaywright(ffmpeg, pwInfo, opts, tempDir) {
  const pw = require(pwInfo.packageName);
  const browser = await pw.chromium.launch({ headless: true });
  const clipPaths = [];

  try {
    const context = await browser.newContext({
      viewport: { width: 1920, height: 1080 },
      deviceScaleFactor: Math.max(1, Math.round(opts.width / 1920)),
    });
    const page = await context.newPage();

    for (const slide of SLIDES) {
      const html = buildSlideHtml(slide, opts.version);
      await page.setContent(html, { waitUntil: "load" });
      await page.waitForTimeout(80);
      const pngPath = path.join(tempDir, `${slide.id}.png`);
      await page.screenshot({ path: pngPath, type: "png" });

      const clipPath = path.join(tempDir, `${slide.id}.mp4`);
      console.log(`[playwright] Encoding ${slide.id} (${slide.duration}s)...`);
      encodeSlideFromPng(ffmpeg.path, pngPath, clipPath, slide.duration, opts);
      clipPaths.push(clipPath);
    }

    await context.close();
  } finally {
    await browser.close();
  }

  concatClips(ffmpeg.path, clipPaths, opts.out);
}

function renderWithFfmpegFallback(ffmpeg, opts, tempDir) {
  const fonts = findSystemFonts();
  const scale = opts.height / 2160;
  const px = (n) => Math.max(10, Math.round(n * scale));
  const fade = 0.45;
  const clipPaths = [];

  const fontArg = (fontPath) =>
    fontPath ? `:fontfile='${escapeFilterPath(fontPath)}'` : "";

  for (const slide of SLIDES) {
    const title = slide.title.replace(/1\.0\.4/g, opts.version);
    const writeText = (suffix, text) => {
      const filePath = path.join(tempDir, `${slide.id}-${suffix}.txt`);
      fs.writeFileSync(filePath, text, "utf8");
      return escapeFilterPath(filePath);
    };

    const badgeFile = writeText("badge", slide.badge);
    const titleFile = writeText("title", title);
    const subtitleFile = writeText("subtitle", slide.subtitle);
    const indexFile = writeText("index", slide.index || `v${opts.version}`);
    const footerLeftFile = writeText("footer-l", `L-MPV Enhanced v${opts.version}`);
    const footerRightFile = writeText(
      "footer-r",
      `${opts.width}x${opts.height} · Silent H.264`
    );

    const cardX = px(232);
    const cardY = px(480);
    const cardW = opts.width - px(464);
    const cardH = px(1200);
    const fadeOutStart = Math.max(0, slide.duration - fade).toFixed(2);

    const filters = [
      // Subtle top accent bar and card backdrop
      `drawbox=x=0:y=0:w=${opts.width}:h=${px(12)}:color=${hexToFfmpegColor(slide.accent, 0.95)}:t=fill`,
      `drawbox=x=${cardX}:y=${cardY}:w=${cardW}:h=${cardH}:color=0x0f172a@0.92:t=fill`,
      `drawbox=x=${cardX}:y=${cardY}:w=${px(12)}:h=${cardH}:color=${hexToFfmpegColor(slide.accent, 1)}:t=fill`,
      `drawbox=x=${cardX}:y=${cardY}:w=${cardW}:h=${cardH}:color=0x334155@0.55:t=${px(3)}`,
      // Badge & index
      `drawtext=textfile='${badgeFile}'${fontArg(fonts.mono)}:fontsize=${px(42)}:fontcolor=${hexToFfmpegColor(slide.accent, 1)}:x=${cardX}:y=${px(340)}`,
      `drawtext=textfile='${indexFile}'${fontArg(fonts.mono)}:fontsize=${px(42)}:fontcolor=0x94a3b8:x=w-tw-${cardX}:y=${px(340)}`,
      // Title & subtitle
      `drawtext=textfile='${titleFile}'${fontArg(fonts.bold)}:fontsize=${px(slide.kind === "feature" ? 132 : 162)}:fontcolor=0xf8fafc:x=${cardX + px(140)}:y=${cardY + px(150)}`,
      `drawtext=textfile='${subtitleFile}'${fontArg(fonts.regular)}:fontsize=${px(62)}:fontcolor=0xcbd5e1:x=${cardX + px(140)}:y=${cardY + px(355)}`,
      // Divider
      `drawbox=x=${cardX + px(140)}:y=${cardY + px(485)}:w=${cardW - px(280)}:h=${px(3)}:color=0x334155@0.8:t=fill`,
    ];

    slide.bullets.forEach((bullet, i) => {
      const bulletFile = writeText(`b${i}`, bullet);
      const rowY = cardY + px(585 + i * 165);
      filters.push(
        `drawbox=x=${cardX + px(140)}:y=${rowY + px(18)}:w=${px(26)}:h=${px(26)}:color=${hexToFfmpegColor(slide.accent, 1)}:t=fill`
      );
      filters.push(
        `drawtext=textfile='${bulletFile}'${fontArg(fonts.regular)}:fontsize=${px(56)}:fontcolor=0xe2e8f0:x=${cardX + px(200)}:y=${rowY}`
      );
    });

    // Footer
    filters.push(
      `drawtext=textfile='${footerLeftFile}'${fontArg(fonts.mono)}:fontsize=${px(38)}:fontcolor=0x64748b:x=${cardX}:y=h-${px(160)}`,
      `drawtext=textfile='${footerRightFile}'${fontArg(fonts.mono)}:fontsize=${px(38)}:fontcolor=0x64748b:x=w-tw-${cardX}:y=h-${px(160)}`,
      `fade=t=in:st=0:d=${fade}`,
      `fade=t=out:st=${fadeOutStart}:d=${fade}`,
      "format=yuv420p"
    );

    const clipPath = path.join(tempDir, `${slide.id}.mp4`);
    console.log(`[ffmpeg] Rendering ${slide.id} (${slide.duration}s)...`);
    runChecked(
      ffmpeg.path,
      [
        "-y",
        "-f",
        "lavfi",
        "-i",
        `color=c=0x07090f:s=${opts.width}x${opts.height}:r=${opts.fps}:d=${slide.duration}`,
        "-vf",
        filters.join(","),
        "-c:v",
        "libx264",
        "-preset",
        opts.preset,
        "-crf",
        String(opts.crf),
        "-pix_fmt",
        "yuv420p",
        "-an",
        clipPath,
      ],
      `Render slide ${slide.id}`
    );
    clipPaths.push(clipPath);
  }

  concatClips(ffmpeg.path, clipPaths, opts.out);
}

async function main() {
  const opts = parseArgs(process.argv.slice(2));
  const ffmpeg = findFfmpeg();
  const pwInfo = detectPlaywright();
  const fonts = findSystemFonts();

  console.log("=== L-MPV Enhanced Release Tour Video Pipeline ===");
  console.log(`Target:     ${opts.out}`);
  console.log(`Resolution: ${opts.width}x${opts.height} @ ${opts.fps} fps (silent)`);
  console.log(`Encode:     libx264 | crf=${opts.crf} | preset=${opts.preset} | yuv420p | +faststart`);
  console.log(
    `FFmpeg:     ${ffmpeg ? `${ffmpeg.path} (${ffmpeg.bundled ? "bundled" : "system"})` : "MISSING"}`
  );
  if (ffmpeg?.version) console.log(`            ${ffmpeg.version}`);
  console.log(
    `Playwright: ${pwInfo ? `${pwInfo.packageName} (${pwInfo.resolvedPath})` : "not installed (will use ffmpeg fallback)"}`
  );
  console.log(
    `Fonts:      bold=${fonts.bold || "default"} regular=${fonts.regular || "default"} mono=${fonts.mono || "default"}`
  );

  if (opts.checkOnly) {
    if (!ffmpeg) {
      console.error("ERROR: No working ffmpeg binary found.");
      process.exit(1);
    }
    return;
  }

  if (!ffmpeg) {
    throw new Error(
      "No working ffmpeg binary found. Expected src-tauri/binaries/ffmpeg.exe or ffmpeg on PATH."
    );
  }

  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), "lmpv-tour-"));
  let usedMode = "ffmpeg";

  try {
    const wantsPlaywright =
      opts.mode === "playwright" || (opts.mode === "auto" && pwInfo !== null);

    if (wantsPlaywright) {
      if (!pwInfo) {
        throw new Error(
          "--mode=playwright requested, but neither 'playwright' nor 'playwright-core' is installed."
        );
      }
      try {
        await renderWithPlaywright(ffmpeg, pwInfo, opts, tempDir);
        usedMode = "playwright";
      } catch (err) {
        if (opts.mode === "playwright") throw err;
        console.warn(
          `[warn] Playwright render failed (${err.message}); falling back to FFmpeg drawtext cards.`
        );
        renderWithFfmpegFallback(ffmpeg, opts, tempDir);
      }
    } else {
      renderWithFfmpegFallback(ffmpeg, opts, tempDir);
    }

    const stat = fs.statSync(opts.out);
    const totalSeconds = SLIDES.reduce((acc, s) => acc + s.duration, 0);
    console.log(
      `\nDone (${usedMode}): ${opts.out} (${(stat.size / (1024 * 1024)).toFixed(2)} MB, ${totalSeconds.toFixed(1)}s)`
    );
  } finally {
    if (!opts.keepTemp) {
      fs.rmSync(tempDir, { recursive: true, force: true });
    } else {
      console.log(`Kept temp directory: ${tempDir}`);
    }
  }
}

main().catch((err) => {
  console.error(`\nERROR: ${err.message}`);
  process.exit(1);
});
