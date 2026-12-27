# L-MPV — 5.1.2 Spatial Audio, Portable Setup & Codec Badge Integration

Technical reference for the local **L-MPV v2.8.6** workspace (`f:\_Sorted\DevProjects\mpv`), covering the Windows WASAPI audio pipeline, 5.1.2 immersive format behavior, DTS ecosystem interactions, custom codec/channel badge integration, source builds, and portable deployment.

> **Upstream repo:** `https://github.com/Menely/L-MPV.git` (`main` @ `e310d10`)
> **Stack:** Tauri v2 (`tauri = "2"`) · Rust (edition 2021) · React `19.3.0` · TypeScript `~5.9.3` · Vite `7.3.8` · `libmpv-2.dll`
> **Portable quick-start:** [L-MPV-v2.8.6-portable/README.md](file:///f:/_Sorted/DevProjects/mpv/L-MPV-v2.8.6-portable/README.md)

---

## 1. Repository & Portable Layout

```text
f:\_Sorted\DevProjects\mpv\
├── src-tauri\src\
│   ├── mpv_manager.rs              # libmpv init, config-dir, WASAPI & sinc resampling
│   ├── mpv_manager\track_queries.rs# Track snapshot & active audio info (demux-channel-count)
│   ├── audio_filter.rs             # Optional lavfi dynaudnorm / acompressor / alimiter
│   └── commands\dto.rs             # IPC DTOs (TrackInfo.channels)
├── src\
│   ├── contexts\PlayerStateContext.tsx
│   ├── utils\audioBadgeResolver.ts # Codec & channel logo matcher
│   ├── components\common\AudioBadges.tsx
│   ├── components\modals\media-info-overlay\
│   │   ├── MediaInfoAudioSection.tsx
│   │   └── MediaInfoTracksSection.tsx
│   └── components\player\controls\track-popover\
│       ├── TrackRow.tsx
│       └── TrackPopovers.tsx
├── public\assets\audio-badges\
│   ├── codec\                      # 87 logo files (PNG/SVG)
│   └── channels\                   # 40 layout files (PNG, white/black, text/icon)
└── L-MPV-v2.8.6-portable\          # Duplicate archive at F:\_Sorted\Archives\L-MPV-v2.8.6-portable
    ├── l-mpv.exe                   # 28,510,208 B (27.2 MiB / 28.5 MB) — stock v2.8.6
    ├── libmpv-2.dll                # 122,912,768 B (122.9 MB)
    ├── ffmpeg.exe                  # 108,967,424 B (109.0 MB) — gyan.dev essentials
    ├── mediainfo.dll               # 8,564,120 B (8.56 MB)
    ├── checksums.json              # blake3 hash for stock l-mpv.exe
    ├── LICENSE                     # 34,406 B (GPL-3.0-or-later)
    ├── config\presets\             # Empty; create config\mpv.conf here
    ├── fonts\                      # 7 files
    ├── licenses\                   # 6 files
    └── models\onnx\                # Empty
```

### Bundled Toolchain & Checksums

| File | Size (bytes) | Details |
|---|---:|---|
| [l-mpv.exe](file:///f:/_Sorted/DevProjects/mpv/L-MPV-v2.8.6-portable/l-mpv.exe) | `28,510,208` | Stock v2.8.6; `blake3`: `a20a9ebeeec0c2d69588566b1cdee32895fe8b7c6bdf31faa0e1e3e043b9e068` ([checksums.json](file:///f:/_Sorted/DevProjects/mpv/L-MPV-v2.8.6-portable/checksums.json)) |
| [libmpv-2.dll](file:///f:/_Sorted/DevProjects/mpv/L-MPV-v2.8.6-portable/libmpv-2.dll) | `122,912,768` | Loaded dynamically via `libloading` |
| [ffmpeg.exe](file:///f:/_Sorted/DevProjects/mpv/L-MPV-v2.8.6-portable/ffmpeg.exe) | `108,967,424` | `2026-11-09-git-16a345b022-essentials_build-www.gyan.dev`, `libavutil 61.20.100`, decoders include `truehd`, `mlp`, `eac3`, `dca` |
| [mediainfo.dll](file:///f:/_Sorted/DevProjects/mpv/L-MPV-v2.8.6-portable/mediainfo.dll) | `8,564,120` | Stream metadata inspection |

---

## 2. Audio Pipeline Architecture

### 2.1 `libmpv` Initialization ([mpv_manager.rs](file:///f:/_Sorted/DevProjects/mpv/src-tauri/src/mpv_manager.rs))

`MpvManager::new` loads portable config first ([mpv_manager.rs#L343-L345](file:///f:/_Sorted/DevProjects/mpv/src-tauri/src/mpv_manager.rs#L343-L345)):

- `config=yes`
- `config-dir=<portable_dir>/config`

It then pins the default Windows WASAPI & resampling options ([mpv_manager.rs#L434-L448](file:///f:/_Sorted/DevProjects/mpv/src-tauri/src/mpv_manager.rs#L434-L448)):

| Option | Pinned Value | Purpose |
|---|---|---|
| `ao` | `wasapi` | Windows WASAPI audio output |
| `audio-buffer` | `0.2` | 200 ms responsive seek buffer |
| `audio-channels` | `auto-safe` | Match Windows endpoint speaker layout |
| `audio-pitch-correction` | `yes` | Preserve pitch during speed changes |
| `audio-normalize-downmix` | `yes` | Prevent clipping on multichannel downmix |
| `gapless-audio` | `yes` | Keep audio endpoint open across compatible tracks |
| `volume-max` | `150.0` | Allow software boost up to 150% |
| `audio-resample-filter-size` | `32` | Sinc resampler tap count |
| `audio-resample-phase-shift` | `14` | Sinc filter phase resolution |
| `audio-resample-linear` | `yes` | Linear interpolation between filter phases |
| `audio-resample-cutoff` | `0.97` | Relative sinc cutoff frequency |
| `audio-swresample-o` | `dither_method=triangular_hp` | High-pass triangular dithering |

> **Important:** `audio-spdif` and `audio-exclusive` are **unset** in `mpv_manager.rs`, so `config/mpv.conf` controls them directly. However, because `config-dir` is set *before* lines 434–448, options pinned in Rust (such as `audio-pitch-correction=yes` and `ao=wasapi`) can override values in `mpv.conf` at startup. For strict passthrough, keep playback speed at `1.0x`, disable all audio filters, and verify active properties in `mpv.log` (or unpin `audio-pitch-correction` if building from source).

### 2.2 Optional `lavfi` Audio Filters ([audio_filter.rs](file:///f:/_Sorted/DevProjects/mpv/src-tauri/src/audio_filter.rs))

`audio_filter_chain(mode, limiter)` constructs the `af` string using three constants:

- `DYNAUDNORM_FILTER` ([audio_filter.rs#L18-L19](file:///f:/_Sorted/DevProjects/mpv/src-tauri/src/audio_filter.rs#L18-L19)): `dynaudnorm=framelen=500:gausssize=15:maxgain=2.5:peak=0.90:compress=8:threshold=0.008:overlap=0.5`
- `NIGHT_MODE_FILTER` ([audio_filter.rs#L14-L15](file:///f:/_Sorted/DevProjects/mpv/src-tauri/src/audio_filter.rs#L14-L15)): `acompressor=threshold=0.25:ratio=3:attack=10:release=450:makeup=1:knee=2:link=maximum:detection=rms` (stored as `"loudnorm"` in `settings.json` for backward compatibility)
- `ALIMITER_FILTER` ([audio_filter.rs#L10-L11](file:///f:/_Sorted/DevProjects/mpv/src-tauri/src/audio_filter.rs#L10-L11)): `alimiter=level_in=1:level_out=1:limit=1:attack=5:release=50`

For **HDMI bitstream passthrough**, normalization **must** be `Off` (`AudioNormalizeMode::Off` / `"no"`) with the limiter disabled (`false`) so `audio_filter_chain` returns `""` (`af=`). Any active `lavfi` filter forces software PCM decoding and destroys the encoded Atmos / DTS:X bitstream.

---

## 3. 5.1.2 Spatial Audio Behavior

### 3.1 Bed Decoding vs. Object Bitstreaming

| Source Format | FFmpeg / libmpv Software Decode | True 5.1.2 Height Object Rendering |
|---|---|---|
| **Dolby TrueHD + Atmos** | Decodes 5.1/7.1 bed via `truehd` / `mlp` (`mlpdec`); **drops** Atmos height objects | Requires HDMI bitstream passthrough (`audio-spdif=truehd`) to an Atmos-capable AVR/soundbar |
| **E-AC-3 + JOC (DD+ Atmos)** | Decodes 5.1 bed via `eac3`; **drops** JOC spatial metadata | Requires HDMI bitstream passthrough (`audio-spdif=eac3`) |
| **DTS-HD MA / DTS:X** | Decodes core/lossless 5.1/7.1 bed via `dca`; **drops** DTS:X object metadata | Requires HDMI bitstream passthrough (`audio-spdif=dts,dts-hd`) |
| **AC-3 / DTS** | Decodes 5.1 bed | Optional bitstream (`ac3,dts`) or clean PCM decode |
| **Auro-3D** (Octopus / Auro-Cx / AM4HP / 3-Layer SOFA) | **Not decoded** by stock `libmpv` / FFmpeg | Not supported in stock L-MPV; requires external certified Auro-3D decoder |

To deliver **true 5.1.2 object rendering**, L-MPV must pass the untouched compressed bitstream over HDMI in exclusive WASAPI mode:

```ini
audio-spdif=ac3,eac3,dts,dts-hd,truehd
audio-exclusive=yes
audio-pitch-correction=no
af=
```

On the AVR/soundbar side, set the listening mode to **Direct / Auto / Straight** so the hardware decoder renders the embedded Atmos or DTS:X height objects to the `.2` ceiling/up-firing channels.

### 3.2 DTS Ecosystem Comparison

| Technology | Runtime Path | Interaction with `audio-exclusive=yes` HDMI Passthrough | Height Objects from MKV |
|---|---|---|---|
| **DTS:X for Home Theater** *(via DTS Sound Unbound)* | Windows Spatial Audio (`ISpatialAudioClient`) | **Bypassed** by exclusive HDMI passthrough | Does **not** extract objects from FFmpeg-decoded MKVs; only works with apps feeding `ISpatialAudioClient` directly |
| **DTS Headphone:X** *(via DTS Sound Unbound)* | Windows shared-mode Spatial Audio endpoint | **Incompatible** with exclusive passthrough; requires shared-mode PCM (`audio-exclusive=no`, no `audio-spdif`) | Virtualizes L-MPV's decoded 5.1/7.1 PCM bed for headphones; original height objects remain dropped by FFmpeg |
| **DTS:X Ultra** | OEM Audio Processing Object (APO) for built-in laptop speakers / onboard 3.5 mm jacks | **Bypassed** on exclusive HDMI passthrough | Requires shared-mode PCM; applies OEM speaker tuning/virtualization only and does **not** restore stripped height objects |

---

## 4. Custom Codec & Channel Badge Integration

Custom monochrome audio badges were staged from `F:\_Sorted\Archives\Res-codec-logos` into `public\assets\audio-badges\` and wired across backend IPC DTOs and frontend track views.

### 4.1 Asset Inventory

- **Codec logos** (`public\assets\audio-badges\codec\`): **87 files**
- **Channel layout badges** (`public\assets\audio-badges\channels\`): **40 files** (`*_text-{white,black}.png` and icon-only `*-{white,black}.png`)
- **Renamed asset:** `dts-x-seeklogo.svg` → [dts-x.svg](file:///f:/_Sorted/DevProjects/mpv/public/assets/audio-badges/codec/dts-x.svg) (`4,466` B)
- **Resized oversized rasters** (normalized to **128 px height** via Pillow):
  - [datmos-white.png](file:///f:/_Sorted/DevProjects/mpv/public/assets/audio-badges/codec/datmos-white.png) — `9,578` B (`9.6 KB`)
  - [mqa-horizontal.png](file:///f:/_Sorted/DevProjects/mpv/public/assets/audio-badges/codec/mqa-horizontal.png) — `18,958` B (`19.0 KB`)
  - [sony-ra-white.png](file:///f:/_Sorted/DevProjects/mpv/public/assets/audio-badges/codec/sony-ra-white.png) — `23,303` B (`23.3 KB`)
  - [sony-ra-black.png](file:///f:/_Sorted/DevProjects/mpv/public/assets/audio-badges/codec/sony-ra-black.png) — `22,462` B (`22.5 KB`)

### 4.2 Modified & Added Source Files

**Backend (Rust / Tauri):**
- [src-tauri/src/commands/dto.rs](file:///f:/_Sorted/DevProjects/mpv/src-tauri/src/commands/dto.rs#L131-L153) — added `#[serde(default)] pub channels: String` to `TrackInfo` (line `147`).
- [src-tauri/src/mpv_manager/track_queries.rs](file:///f:/_Sorted/DevProjects/mpv/src-tauri/src/mpv_manager/track_queries.rs#L490-L569) — populated `TrackInfo.channels` from `track-list/{i}/demux-channel-count` for audio tracks (line `565`), keeping the real source channel count even when WASAPI downmixes via `audio-channels=auto-safe`. `get_active_audio_info` (line `610`) already prioritizes `demux-channel-count` (line `651`).

**Frontend (React / TypeScript):**
- [src/contexts/PlayerStateContext.tsx](file:///f:/_Sorted/DevProjects/mpv/src/contexts/PlayerStateContext.tsx#L91-L100) — added `channels?: string` to `TrackInfo` (line `98`).
- [src/utils/audioBadgeResolver.ts](file:///f:/_Sorted/DevProjects/mpv/src/utils/audioBadgeResolver.ts) — `resolveAudioCodecBadge` and `resolveAudioChannelBadge` with height-layer suffix detection (`5.1.2`, `7.1.4`, `9.1.6`) from track titles.
- [src/components/common/AudioBadges.tsx](file:///f:/_Sorted/DevProjects/mpv/src/components/common/AudioBadges.tsx) — `<AudioCodecBadge />` and `<AudioChannelBadge />` components with automatic light-theme inversion for white-only logos (`datmos-white.png`, `dts-x.svg`, `mqa-horizontal.png`).
- [src/components/modals/media-info-overlay/MediaInfoAudioSection.tsx](file:///f:/_Sorted/DevProjects/mpv/src/components/modals/media-info-overlay/MediaInfoAudioSection.tsx) — displays active stream codec + channel logos.
- [src/components/modals/media-info-overlay/MediaInfoTracksSection.tsx](file:///f:/_Sorted/DevProjects/mpv/src/components/modals/media-info-overlay/MediaInfoTracksSection.tsx) — renders logo badges for **audio tracks only**; subtitle tracks retain plain text codec badges.
- [src/components/player/controls/track-popover/TrackRow.tsx](file:///f:/_Sorted/DevProjects/mpv/src/components/player/controls/track-popover/TrackRow.tsx) — added optional `badge?: React.ReactNode` slot.
- [src/components/player/controls/track-popover/TrackPopovers.tsx](file:///f:/_Sorted/DevProjects/mpv/src/components/player/controls/track-popover/TrackPopovers.tsx) — passes compact icon-only (`withText={false}`, `height={11}`) codec/channel badges for audio tracks.

---

## 5. Build Status & Source Build Steps

### Current Status

- **Frontend (`tsc --noEmit && npm run build`):** Passed (`✓ built in 4.43s`).
- **Backend (`src-tauri`):** **Not built yet** — `rustup` has no default toolchain configured on this machine.
- **Portable binary (`L-MPV-v2.8.6-portable/l-mpv.exe`):** Stock v2.8.6 release (does **not** include the custom badge UI changes until rebuilt and copied over).

### Building from Source

```powershell
# 1. Configure default Rust toolchain (one-time)
rustup default stable

# 2. Verify backend compiles
cargo check --manifest-path f:\_Sorted\DevProjects\mpv\src-tauri\Cargo.toml

# 3. Build frontend + Tauri executable (no installer bundle)
cd f:\_Sorted\DevProjects\mpv
npm run build
npm run build:exe   # runs: tauri build --no-bundle
```

For a full installer bundle, run `npm run build:bundle` (`tauri build`). After building, copy the compiled `l-mpv.exe` from `src-tauri\target\release\l-mpv.exe` into `L-MPV-v2.8.6-portable\` alongside `libmpv-2.dll`, `ffmpeg.exe`, and `mediainfo.dll`.

---

## 6. Portable Setup (`config/mpv.conf`)

Create `f:\_Sorted\DevProjects\mpv\L-MPV-v2.8.6-portable\config\mpv.conf`.

### Profile A — HDMI Bitstream Passthrough (True 5.1.2 to AVR / Soundbar)

```ini
# TrueHD Atmos, DD+ (E-AC-3 JOC), DTS-HD MA / DTS:X passthrough over HDMI
ao=wasapi
audio-spdif=ac3,eac3,dts,dts-hd,truehd
audio-exclusive=yes
audio-pitch-correction=no
af=
```

Also ensure in L-MPV's UI settings:
- Audio normalization: **Off** (`no`)
- Audio limiter: **Disabled**
- Playback speed: **`1.0x`**

### Profile B — Shared-Mode PCM (DTS Headphone:X / DTS:X Ultra / Laptop Speakers)

Comment out or omit the passthrough lines so Windows Spatial Audio / OEM APOs receive decoded 5.1/7.1 PCM:

```ini
ao=wasapi
audio-exclusive=no
audio-channels=auto-safe
```

---

## 7. Troubleshooting

| Symptom | Cause | Fix |
|---|---|---|
| AVR displays `Multi-Ch PCM` instead of `Dolby Atmos` / `DTS:X` | Bitstream disabled, exclusive mode off, or a `lavfi` filter (`dynaudnorm`, night mode, `alimiter`) is active | Set Profile A in `config/mpv.conf`, disable normalization & limiter in UI, set speed to `1.0x`, and put AVR in **Direct / Auto / Straight** mode |
| No audio / silent playback with `audio-exclusive=yes` | Another app holds the WASAPI endpoint, or volume/pitch processing is conflicting | Close other audio apps, keep Windows endpoint set to allow exclusive mode, keep speed at `1.0x`, and verify `mpv.log` |
| `audio-pitch-correction=no` appears ignored | `mpv_manager.rs` sets `config-dir` before pinning `audio-pitch-correction=yes` (line `438`) | Keep playback speed at `1.0x` or unpin `audio-pitch-correction` in `mpv_manager.rs` and rebuild |
| DTS:X Ultra / DTS Headphone:X has no effect | Exclusive HDMI passthrough bypasses Windows Spatial Audio and OEM APOs | Switch to Profile B (`audio-exclusive=no`, remove `audio-spdif`). Remember FFmpeg bed-decoding still drops height objects |
| Auro-3D track fails to play heights or falls back to core | Stock `libmpv` / FFmpeg does not implement Octopus / Auro-Cx / AM4HP / 3-Layer SOFA decoding | Use an external certified Auro-3D player/decoder |
| Custom codec/channel logos don't appear in portable app | `L-MPV-v2.8.6-portable/l-mpv.exe` is still stock v2.8.6 | Run `rustup default stable && npm run build && npm run build:exe` and copy the rebuilt binary into the portable folder |
| `cargo check` fails with missing default toolchain | `rustup` has no default toolchain set | Run `rustup default stable` first |
