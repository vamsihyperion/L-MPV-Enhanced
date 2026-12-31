<a id="top"></a>

<p align="center">
  <img src="./assets/banner.png" alt="L-MPV Enhanced Banner" width="100%">
</p>

<h1 align="center">L-MPV Enhanced</h1>

<p align="center">
  <b>A modern, portable media player for Windows &amp; Linux with rich format badges, interactive disc menus, Hi-Res audio, built-in shaders, and online streaming.</b><br>
  Built on <b>Tauri</b>, <b>React</b>, <b>libmpv</b>, and <b>libplacebo</b>.
</p>

<p align="center">
  <a href="https://github.com/vamsihyperion/L-MPV-Enhanced/releases/latest"><img src="https://img.shields.io/badge/Version-v2.0.2-10b981?style=for-the-badge&labelColor=21262d" alt="Version v2.0.2"></a>
  <a href="https://github.com/vamsihyperion/L-MPV-Enhanced/releases"><img src="https://img.shields.io/badge/Releases-Download-0891b2?style=for-the-badge&logo=github&logoColor=white&labelColor=21262d" alt="Releases"></a>
  <a href="https://github.com/vamsihyperion/L-MPV-Enhanced/issues"><img src="https://img.shields.io/badge/Issues-Report%20a%20Bug-d97706?style=for-the-badge&logo=github&logoColor=white&labelColor=21262d" alt="Issues"></a>
  <a href="https://t.me/vaathimpv"><img src="https://img.shields.io/badge/Telegram-Join-26A5E4?style=for-the-badge&logo=telegram&logoColor=white&labelColor=21262d" alt="Telegram"></a>
  <a href="https://www.reddit.com/r/LMPVEnhanced/"><img src="https://img.shields.io/badge/Reddit-r%2FLMPVEnhanced-FF4500?style=for-the-badge&logo=reddit&logoColor=white&labelColor=21262d" alt="Reddit"></a>
  <a href="./LICENSE"><img src="https://img.shields.io/badge/License-GPLv3-4f46e5?style=for-the-badge&labelColor=21262d" alt="License GPLv3"></a>
</p>

<p align="center">
  <img src="https://img.shields.io/badge/Platform-Windows%2010%2F11%20%7C%20Linux%20x64-374151?style=flat-square&logo=windows&logoColor=white&labelColor=21262d" alt="Windows 10/11 and Linux x64">
  <img src="https://img.shields.io/badge/Packages-Portable%20%7C%20AppImage%20%7C%20DEB%20%7C%20RPM-0f766e?style=flat-square&labelColor=21262d" alt="Portable, AppImage, DEB, and RPM">
  <img src="https://img.shields.io/badge/Languages-English%20%7C%20Russian-374151?style=flat-square&labelColor=21262d" alt="English and Russian">
</p>

<p align="center">
  <sub>
    <a href="#about">About</a> &nbsp;·&nbsp;
    <a href="#comparison">Stock vs Enhanced</a> &nbsp;·&nbsp;
    <a href="#color-options">Color &amp; HDR</a> &nbsp;·&nbsp;
    <a href="#architecture">Architecture</a> &nbsp;·&nbsp;
    <a href="#quick-start">Quick Start</a> &nbsp;·&nbsp;
    <a href="#shortcuts">Shortcuts</a> &nbsp;·&nbsp;
    <a href="#build">Build from Source</a> &nbsp;·&nbsp;
    <a href="#repositories">Open-Source Repositories</a> &nbsp;·&nbsp;
    <a href="#acknowledgements">Acknowledgements</a> &nbsp;·&nbsp;
    <a href="#license">License</a>
  </sub>
</p>

---

<a id="about"></a>

## About L-MPV Enhanced

**L-MPV Enhanced** is a portable desktop media player for Windows that combines crisp, hardware-accelerated video playback with a clean, customizable interface. It runs straight from its own folder — keeping your settings, cache, screenshots, and optional AI upscaling models right next to the app.

Whether you are watching 4K HDR movies, Blu-ray or DVD ISO discs, anime with real-time upscaling, or online streams from M3U8, DASH, and YouTube links, everything is built in and ready out of the box.

<p align="center">
  <img src="./assets/enhanced/dts-hd-ma-showcase.jpg" alt="L-MPV Enhanced Player Interface" width="100%">
</p>

### Highlights

- **Smart, uncluttered interface** — Choose from modern translucent themes, three player bar styles (*Capsule*, *Modern*, and *Classic*), custom fonts, and adjustable opacity.
- **Clear audio and video badges** — Instantly see what format is playing, including Dolby Atmos, TrueHD, DTS:X, Auro-3D, 4K, HDR10, Dolby Vision, and IMAX GT / Digital aspect ratios.
- **Easy GPU control** — Let the player pick the best graphics card automatically or switch between your integrated (iGPU) and dedicated (dGPU) graphics with a live active GPU readout.
- **Cleaner right-click menus** — Video settings and Video FX (including Anime4K presets) are separated into clear menus with helpful inline `i` info tooltips.
- **Better track browsing** — Audio and subtitle tracks show compact language tags like `[EN]`, `[TA]`, `[TE]`, and `[HI]`, plus one-click export and full-text subtitle search.
- **Built-in streaming and disc support** — Play M3U8, DASH, and YouTube URLs with a Cookies helper and stream quality selector, or open Blu-ray and DVD ISO files directly.
- **Venue Immersion 360°** — Optional spatial audio experience for headphones and stereo setups, right from the audio menu.
- **Optional 4K AI upscaling** — Download the upscaling engine from Settings when you want real-time sharpening and upscaling for anime and video.

---

<a id="whats-new"></a>

## What's New

Simple summary of the latest updates in **L-MPV Enhanced v2.0.2**:

- **Now Available on Linux** — Download ready-to-run **AppImage** (all-in-one portable with media libraries included), **.deb** (Ubuntu / Debian / Mint), and **.rpm** (Fedora / openSUSE) packages alongside the Windows installer and portable build.
- **Built-In Shaders Fixed for Linux Installs** — `.deb` and `.rpm` installs now automatically save and load the 15 built-in upscaling shaders in your personal folder (`~/.local/share/l-mpv/config/shaders`) instead of a read-only system folder.
- **True-to-Original Colors by Default** — Matches standard mpv colors out of the box with simple *Auto / On / Off* controls and one-click **Apply Auto-Match**.
- **Smoother YouTube Streaming & Audio Switching** — Working online video links with sound, **Output Device** at the top of the Audio menu, and paged track lists.
- **Interactive DVD & Blu-ray Menus + Hi-Res Audio** — Working clickable disc menus, Exclusive / DoP output for compatible DACs, custom shortcuts, and picture adjustments all built in.

---

<a id="comparison"></a>

## Stock L-MPV vs L-MPV Enhanced

| Feature | Stock L-MPV | L-MPV Enhanced |
| :--- | :--- | :--- |
| **Audio & Video Badges** | Basic media details | Rich on-screen badges for **Atmos, TrueHD, DTS:X, Auro-3D, 4K, HDR10, Dolby Vision, IMAX GT & Digital** |
| **GPU Selection** | Uses default system GPU | **Smart Auto / iGPU / dGPU** selector with live **Active GPU** readout |
| **Context Menu** | Combined video options | Separate **Video** & **Video FX** menus with **Anime4K presets** and inline **"i" info tooltips** |
| **Track Language Tags** | Raw track titles only | Clean, scannable language tags (**`[EN]`**, **`[TA]`**, **`[TE]`**, **`[HI]`**, etc.) |
| **Network Streaming** | Basic URL playback | **M3U8 / DASH / YouTube** playback with **Cookies Modal** and **Stream Quality selector** |
| **Disc ISO** | Not highlighted | Direct **Blu-ray & DVD ISO** playback |
| **Venue Immersion 360°** | Not included | Built-in **Venue Immersion 360°** spatial audio option |
| **Interface Languages** | English & Russian | **English & Russian** with instant switching |
| **Dolby Vision Safe Mode** | Uses default renderer | **DV Safe Mode (HDR10 Base Layer)** toggle for accurate colors on Profile 4/7 videos |

> **Tip — Dolby Vision Profile 4 playback:** If a legacy **Dolby Vision Profile 4** (or dual-layer Profile 7) file looks dark or washed out, right-click → **Video → HDR → DV Safe Mode (HDR10 Base Layer)**. It switches cleanly to the HDR10 base layer so colors match VLC and Windows Media Player. Turn it back off for regular Dolby Vision Profile 5/8 movies.

---

<a id="color-options"></a>

## Color Accuracy & Video / HDR Options

**L-MPV Enhanced** now matches **stock mpv** colors right out of the box — no tweaking required. On Windows, it starts with **Direct3D 11 (D3D11)** graphics output first (just like stock mpv) and leaves **Tone Mapping**, **Colorspace Hint**, **Gamut Mapping**, and **HDR Peak Detection** set to **Auto**. That means your screen gets natural, faithful colors automatically whether you are watching standard SDR video or 4K HDR movies.

### Resetting to Stock-mpv Colors (Auto-Match Display)

If you ever experiment with the sliders or dropdowns and want to get back to clean, automatic colors:

1. Open **Settings** (`F2`) and go to the **Video / HDR** tab.
2. Under **HDR & Dolby Vision Color**, click **Apply Auto-Match** next to **Auto-Match Display (Recommended)**.

This resets **Tone Mapping**, **Colorspace Hint**, **Gamut Mapping**, and **HDR Peak Detection** back to **Auto** so they match stock mpv defaults.

### Video, HDR & Color Options Explained

| Option | What It Does | When to Change It |
| :--- | :--- | :--- |
| **Highlight Conversion (Tone Mapping)** | Controls how bright skies, sunlight, and explosions fit your screen (**Auto**, **BT.2390 / Balanced**, **Spline / Smooth Highlights**, **Hable / Cinematic**, **Reinhard / Brighter Midtones**, **Clip / Raw**). | Leave on **Auto** for stock mpv look. Switch to **Balanced (Best for SDR)** if an HDR movie looks too dim on a regular monitor, or **Smooth Highlights** / **Cinematic** to taste. |
| **Send HDR Directly to Monitor (Colorspace Hint)** | Tells Windows whether to pass HDR signals straight to your display (**Auto**, **On**, **Off**). | Leave on **Auto**. Only force **On** when Windows HDR is enabled and you want native HDR output, or **Off** to keep everything in SDR. |
| **Color Preservation Style (Gamut Mapping)** | Controls how wide-gamut movie colors adapt to your screen (**Auto**, **Natural / Perceptual**, **True-to-Source / Relative**, **Punchy / Vivid**, **Soft / Desaturate**, **Unchanged / Clip**). | Leave on **Auto** for faithful colors. Try **Natural** if reds/greens look oversaturated, or **Punchy / Vivid** if you prefer bolder color. |
| **Adaptive Brightness (HDR Peak Detection)** | Measures each scene's brightness so dark shots keep detail and bright highlights stay clear (**Auto**, **On**, **Off**). | Leave on **Auto**. Turn **On** if scenes shift drastically from very dark to very bright, or **Off** if you notice gentle brightness pumping. |
| **HDR Contrast Recovery** | Adjustable slider that brings back crisp detail in shadows and bright highlights when converting HDR to SDR. | Leave at its default unless dark scenes look flat or bright areas look washed out on an SDR screen. |
| **Dolby Vision Fix (Use HDR10 Layer)** | Also called **DV Safe Mode** in the right-click menu. Falls back to the HDR10 base layer for older **Profile 4** or dual-layer **Profile 7** Dolby Vision files. | Keep **OFF** for normal videos and Dolby Vision Profile 5/8. Turn **ON** only if a Dolby Vision video looks dark, washed out, purple, or green. |
| **Deband** | Smooths blocky color steps (banding) in skies, fog, and dark scenes. | Turn **ON** when watching compressed videos or anime with visible stripes in smooth gradients. |
| **Picture & Color Adjustments** | Live sliders for **Brightness**, **Contrast**, **Exposure (Gamma)**, **Saturation**, **Hue**, and **Sharpness**, plus one-click looks (*Default*, *Cinema*, *Vivid*, *Night*). | Adjust anytime with the sliders or keyboard shortcuts: `1`/`2` Contrast, `3`/`4` Brightness, `5`/`6` Exposure (Gamma), `7`/`8` Saturation, and `Alt + Backspace` to reset. |

> **Tip:** All Video, HDR, and Picture changes take effect live while your video plays — only switching your **GPU Selection** requires a quick player restart.

---

<a id="screenshots"></a>

## Feature Screenshots

<table width="100%">
  <tr>
    <td width="50%" align="center" valign="top">
      <b>DTS-HD Master Audio Playback</b><br>
      <sub>Matching official <code>DTS-HD MA 5.1</code> badges across corner, bar &amp; track list</sub><br><br>
      <img src="./assets/enhanced/dts-hd-ma-showcase.jpg" alt="DTS-HD Master Audio Playback" width="100%">
    </td>
    <td width="50%" align="center" valign="top">
      <b>Dolby Atmos TrueHD / E-AC-3 JOC &amp; Precision Volume</b><br>
      <sub>Distinct TrueHD Atmos, DD+, DD badges with <code>− / +</code> volume &amp; 100% unity notch</sub><br><br>
      <img src="./assets/enhanced/dolby-atmos-tracks-volume.jpg" alt="Dolby Atmos Tracks and Precision Volume Slider" width="100%">
    </td>
  </tr>
  <tr>
    <td width="50%" align="center" valign="top">
      <b>Media Info Overlay (TrueHD Atmos)</b><br>
      <sub>Live bitrate graph, GLSL shader state, and matching TrueHD Atmos badges</sub><br><br>
      <img src="./assets/enhanced/mediainfo-dolby-atmos-truehd.jpg" alt="Media Info Overlay with Dolby Atmos TrueHD" width="100%">
    </td>
    <td width="50%" align="center" valign="top">
      <b>DTS-HD Master Audio vs DTS Core</b><br>
      <sub>MediaInfo-powered detection distinguishing lossless MA from core DTS</sub><br><br>
      <img src="./assets/enhanced/dts-hd-ma-vs-dts-core.jpg" alt="DTS-HD Master Audio vs DTS Core Track List" width="100%">
    </td>
  </tr>
  <tr>
    <td width="50%" align="center" valign="top">
      <b>DSD Hi-Res Playback (DoP &amp; Exclusive Mode)</b><br>
      <sub>Direct DSD logo, waveform timeline, and compact controls with quick Disc &amp; PiP access</sub><br><br>
      <img src="./assets/enhanced/dsd-dop-playback.jpg" alt="DSD Hi-Res Audio Playback" width="100%">
    </td>
    <td width="50%" align="center" valign="top">
      <b>Interactive DVD &amp; Blu-ray Menus</b><br>
      <sub>Working click/remote disc menus, 1-click Disc Titles, and clean bottom clearance</sub><br><br>
      <img src="./assets/enhanced/dvd-interactive-menu.jpg" alt="Interactive DVD Setup Menu and Floating Disc Remote" width="100%">
    </td>
  </tr>
  <tr>
    <td width="50%" align="center" valign="top">
      <b>Quick Audio Output, DoP &amp; Video FX Menu</b><br>
      <sub>Switch DAC output devices, Exclusive / DoP modes, and Venue Immersion straight from right-click</sub><br><br>
      <img src="./assets/enhanced/audio-output-dop-menu.jpg" alt="Quick Audio Output Device and Hi-Res DoP Menu" width="100%">
    </td>
    <td width="50%" align="center" valign="top">
      <b>Dolby Atmos 7.1 Clean Playback</b><br>
      <sub>Uncluttered playback bar with PiP toggle, corner badges, and crisp vector logos</sub><br><br>
      <img src="./assets/enhanced/dolby-atmos-playback.jpg" alt="Dolby Atmos 7.1 Playback" width="100%">
    </td>
  </tr>
</table>

---

<a id="architecture"></a>

## Visual Architecture

```mermaid
flowchart TD
    UI["User Interface (React + TypeScript)"] --> Bridge["App Bridge (Tauri + Rust)"]
    Bridge --> Engine["Playback Engine (libmpv + libplacebo)"]
    Engine --> Output["GPU & Audio Output (iGPU / dGPU / HDR10 / WASAPI / FFmpeg)"]
```

- **User Interface (React + TypeScript)** — Handles player controls, themes, track lists, subtitle search, settings, badges, and streaming dialogs.
- **App Bridge (Tauri + Rust)** — Connects the interface to Windows, manages portable settings, GPU detection, subtitle parsing, and helper tools.
- **Playback Engine (libmpv + libplacebo)** — Decodes video, renders HDR and subtitles, applies video effects, and drives smooth playback.
- **GPU & Audio Output (iGPU / dGPU / HDR10 / WASAPI / FFmpeg)** — Sends frames to your selected graphics card and clean audio to your speakers or headphones, with FFmpeg powering extraction and stream tasks.

---

<a id="quick-start"></a>

## Quick Start

1. Download the latest **portable ZIP** from [Releases](https://github.com/vamsihyperion/L-MPV-Enhanced/releases/latest).
2. Extract the folder to any writable location on your Windows 10/11 (x64) PC.
3. Run **`l-mpv.exe`**.

That is it — no installer required. All settings, cache files, and screenshots stay inside the extracted folder.

> **Requirement:** Microsoft Edge **WebView2 Runtime** (already included on most Windows 10 and Windows 11 systems).

### Playing Online Streams & Discs

- **M3U8 / DASH / YouTube:** Press `Ctrl + O` (or open via the menu) to paste a stream URL. If a site requires sign-in or blocks requests, use the built-in **Cookies Modal** and pick your preferred resolution with the **Stream Quality selector**.
- **Blu-ray & DVD ISO:** Open your `.iso` file directly through the file dialog or drag and drop it onto the player window.

### Command-Line Usage (`l-mpv-cli.exe`)

Add the folder containing `l-mpv.exe` and `l-mpv-cli.exe` (e.g. `C:\L-MPV Enhanced`) to your Windows `PATH` (**folder only**, no quotes or `.exe`), open a new terminal, and run:

```powershell
l-mpv-cli -h                                                  # show help
l-mpv-cli -v                                                  # show version
l-mpv-cli movie.mkv                                           # play local file
l-mpv-cli --fullscreen --start 01:30 --volume 80 --speed 1.25 movie.mkv
l-mpv-cli https://youtu.be/VIDEO_ID                           # play stream URL
l-mpv-cli --mediainfo movie.mkv                               # open MediaInfo
```

Supported flags: `-h` / `--help`, `-v` / `--version`, `--mediainfo`, `-f` / `--fullscreen` / `--fs`, `--start <sec|MM:SS|HH:MM:SS>`, `--volume <0-200>`, `--speed <0.25-4.0>`.

---

<a id="shortcuts"></a>

## Essential Shortcuts

You can customize any keyboard shortcut or mouse action in **Settings** (`F2` → *Hotkeys*).

| Action | Default Shortcut |
| :--- | :--- |
| Play / Pause | `Space` or Left Click |
| Seek backward / forward | `←` / `→` |
| Step one frame backward / forward | `,` / `.` |
| Volume up / down | `↑` / `↓` or Mouse Wheel |
| Mute / Unmute | `M` |
| Cycle audio track | `A` |
| Cycle subtitle track | `V` |
| Search subtitles | `Ctrl + F` |
| Fullscreen | `F`, `F11`, or Double Click |
| Open file | `Ctrl + O` or `O` |
| Toggle playlist | `L` or `P` |
| Previous / Next file | `PageUp` / `PageDown` |
| Decrease / Increase speed | `[` / `]` |
| Reset speed to 1.0x | `Backspace` |
| Zoom in / out | `Ctrl` + Mouse Wheel |
| Reset zoom to 100% | `0` |
| Always on top | `T` |
| Toggle letterbox blur | `B` |
| Toggle audio visualizer | `W` |
| Save screenshot (PNG) | `S` |
| Copy current frame | `Ctrl + C` |
| Show video info overlay | `I` |
| Open MediaInfo details | `Shift + F10` |
| Open Settings | `F2` |
| Toggle favorite AI upscaling model | `U` |

---

<a id="build"></a>

## Build from Source

These steps target **Windows 10/11 (x64)** using PowerShell.

### Prerequisites

- **Git**
- **Node.js 22.12+** (or 20.19+) with npm
- **Rust** (`stable-x86_64-pc-windows-msvc` via [rustup](https://rustup.rs/))
- **Microsoft C++ Build Tools** (*Desktop development with C++* workload)
- **Microsoft Edge WebView2 Runtime**

### 1. Clone and install dependencies

```powershell
git clone https://github.com/vamsihyperion/L-MPV-Enhanced.git
Set-Location L-MPV-Enhanced
rustup toolchain install stable-x86_64-pc-windows-msvc
rustup override set stable-x86_64-pc-windows-msvc
npm ci
```

### 2. Add the native libraries

Place `libmpv-2.dll`, `ffmpeg.exe`, and `mediainfo.dll` into `src-tauri/binaries/` (you can copy them from the portable release ZIP on the [Releases page](https://github.com/vamsihyperion/L-MPV-Enhanced/releases/latest)).

### 3. Run in development mode

```powershell
New-Item -ItemType Directory -Force -Path src-tauri/target/debug | Out-Null
Copy-Item -Path "src-tauri/binaries/*" -Destination "src-tauri/target/debug/" -Force
npm run tauri -- dev
```

### 4. Build the release executable

```powershell
npm run build:exe
Copy-Item -Path "src-tauri/binaries/*" -Destination "src-tauri/target/release/" -Force
& "./src-tauri/target/release/l-mpv.exe"
```

To build an installer package instead:

```powershell
npm run build:bundle
```

The installer is created in `src-tauri/target/release/bundle/nsis/`.

---

<a id="repositories"></a>

## Open-Source Build Repositories

L-MPV Enhanced is built with and packages components from these open-source repositories:

| Project | Repository | Role |
| :--- | :--- | :--- |
| **L-MPV** | [Menely/L-MPV](https://github.com/Menely/L-MPV) | Upstream player foundation, UI framework, and themes |
| **mpv** | [mpv-player/mpv](https://github.com/mpv-player/mpv) | Core media playback engine (`libmpv`) |
| **libplacebo** | [haasn/libplacebo](https://github.com/haasn/libplacebo) | GPU video rendering, HDR tone mapping, and shaders |
| **Tauri** | [tauri-apps/tauri](https://github.com/tauri-apps/tauri) | Desktop app framework powering the Rust + WebView2 bridge |
| **FFmpeg** | [FFmpeg/FFmpeg](https://github.com/FFmpeg/FFmpeg) | Audio/subtitle extraction, conversion, and stream helpers |
| **yt-dlp** | [yt-dlp/yt-dlp](https://github.com/yt-dlp/yt-dlp) | Online stream extraction and quality selection |
| **MediaInfoLib** | [MediaArea/MediaInfoLib](https://github.com/MediaArea/MediaInfoLib) | Detailed media container and stream inspection |
| **mpv-AnimeJaNai** | [the-database/mpv-AnimeJaNai](https://github.com/the-database/mpv-AnimeJaNai) | Real-time AI upscaling filter and model support |

---

<a id="acknowledgements"></a>

## Acknowledgements

Special thanks to **[Menely/L-MPV](https://github.com/Menely/L-MPV)** and its contributors for creating the upstream L-MPV player, visual themes, and core playback architecture that **L-MPV Enhanced** builds upon.

Thank you as well to the maintainers and communities behind:

- **[mpv-player/mpv](https://github.com/mpv-player/mpv)** — Flexible, high-performance video playback.
- **[haasn/libplacebo](https://github.com/haasn/libplacebo)** — High-quality GPU rendering and HDR support.
- **[tauri-apps/tauri](https://github.com/tauri-apps/tauri)** — Lightweight, fast desktop application shell.
- **[FFmpeg/FFmpeg](https://github.com/FFmpeg/FFmpeg)** — Versatile multimedia processing tools.
- **[yt-dlp/yt-dlp](https://github.com/yt-dlp/yt-dlp)** — Reliable network streaming support.
- **[MediaArea/MediaInfoLib](https://github.com/MediaArea/MediaInfoLib)** — Accurate media file inspection.
- **[the-database/mpv-AnimeJaNai](https://github.com/the-database/mpv-AnimeJaNai)** — Real-time neural upscaling for anime and video.

---

<a id="stats"></a>

## Downloads & Star History

<p align="center">
  <a href="https://github.com/vamsihyperion/L-MPV-Enhanced/releases"><img src="https://img.shields.io/github/downloads/vamsihyperion/L-MPV-Enhanced/total?style=for-the-badge&color=10b981&labelColor=21262d&label=Total%20Downloads" alt="Total Downloads"></a>
  <a href="https://github.com/vamsihyperion/L-MPV-Enhanced/stargazers"><img src="https://img.shields.io/github/stars/vamsihyperion/L-MPV-Enhanced?style=for-the-badge&color=f59e0b&labelColor=21262d&label=GitHub%20Stars" alt="GitHub Stars"></a>
</p>

### Downloads Over Time

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="./assets/stats/downloads-history-dark.svg" />
    <source media="(prefers-color-scheme: light)" srcset="./assets/stats/downloads-history-light.svg" />
    <img alt="L-MPV Enhanced Downloads History" src="./assets/stats/downloads-history-dark.svg" width="100%" />
  </picture>
</p>

### Star History

<p align="center">
  <a href="https://www.star-history.com/#vamsihyperion/L-MPV-Enhanced&Date">
    <picture>
      <source media="(prefers-color-scheme: dark)" srcset="https://api.star-history.com/svg?repos=vamsihyperion/L-MPV-Enhanced&type=Date&theme=dark" />
      <source media="(prefers-color-scheme: light)" srcset="https://api.star-history.com/svg?repos=vamsihyperion/L-MPV-Enhanced&type=Date" />
      <img alt="Star History Chart" src="https://api.star-history.com/svg?repos=vamsihyperion/L-MPV-Enhanced&type=Date" width="100%" />
    </picture>
  </a>
</p>

---

<a id="license"></a>

## License

This project is licensed under the **GNU General Public License v3.0 or later (GPL-3.0-or-later)**. See [LICENSE](./LICENSE) for the full text.

Third-party license notices are kept in the [licenses/](./licenses/) folder:

- [licenses/libmpv-LICENSE.txt](./licenses/libmpv-LICENSE.txt) — `libmpv-2.dll`
- [licenses/FFmpeg-LICENSE.txt](./licenses/FFmpeg-LICENSE.txt) — `ffmpeg.exe`
- [licenses/MediaInfo-LICENSE.txt](./licenses/MediaInfo-LICENSE.txt) — `mediainfo.dll`
- [licenses/Lucide-LICENSE.txt](./licenses/Lucide-LICENSE.txt) — `lucide-react`
- [licenses/Motion-LICENSE.txt](./licenses/Motion-LICENSE.txt) — `motion`
- [licenses/dnd-kit-LICENSE.txt](./licenses/dnd-kit-LICENSE.txt) — `@dnd-kit/*`

Both [LICENSE](./LICENSE) and [licenses/](./licenses/) are included with every release package.

<p align="center">
  <sub><a href="#top">↑ Back to top</a></sub>
</p>
