//! Management of audio, video, and subtitle tracks.
//!
//! Includes deep scanning algorithms for external tracks
//! and subtitles, heuristic filename matching,
//! and track extraction via FFmpeg.

use super::dir_scan::{
    current_open_generation, dir_mtime, list_folder_while,
};
use super::subtitles::{
    MAX_SUBTITLE_STDOUT_BYTES, decode_subtitle_bytes,
    generate_subtitles_cache_key, is_bitmap_subtitle,
    parse_ass, parse_srt_or_vtt, read_subtitles_cache,
    resolve_external_subtitle_path, write_subtitles_cache,
};
use super::types::{
    escape_mpv_path, get_app_dir, get_data_dir,
    is_audio_extension, is_subtitle_extension, natural_cmp,
    AppSettings, PlayerState, SubtitleLineInfo, TrackInfo,
};
use crate::mpv_manager::MpvManager;
use std::collections::HashSet;
use std::path::{Path, PathBuf};
use std::sync::{Arc, Mutex, OnceLock};
use std::time::SystemTime;
use tauri::State;

#[path = "subtitle_io.rs"]
mod subtitle_io;
static SUBTITLE_ANALYSIS_GENERATION: std::sync::atomic::AtomicU64 = std::sync::atomic::AtomicU64::new(0);
static SUBTITLE_ANALYSIS_LOCK: OnceLock<std::sync::Arc<tokio::sync::Mutex<()>>> = OnceLock::new();

// ─── Track Switching ────────────────────────────────────

/// Switches audio track by ID.
#[tauri::command]
pub fn set_audio_track(
    state: State<'_, PlayerState>,
    track_id: i64,
) -> Result<(), String> {
    state.ebu128.before_audio_change(&state.mpv, track_id);
    state.mpv.set_audio_track_synced(track_id)
}

/// Information about an available audio output device reported by mpv.
#[derive(serde::Serialize, Clone)]
pub struct AudioDeviceInfo {
    /// Internal mpv device name (e.g., `"auto"`, `"wasapi/{guid}"`).
    pub name: String,
    /// Human-readable device label (e.g., `"Speakers (FiiO Q series)"`).
    pub description: String,
    /// Whether this device is currently selected.
    pub active: bool,
}

/// Returns all audio output devices reported by mpv's `audio-device-list`.
#[tauri::command]
pub fn get_audio_devices(
    state: State<'_, PlayerState>,
) -> Result<Vec<AudioDeviceInfo>, String> {
    let mpv = &state.mpv;
    let active_name = mpv
        .get_property_string("audio-device")
        .unwrap_or_default()
        .trim()
        .to_string();
    let raw_json = mpv
        .get_property_string("audio-device-list")
        .unwrap_or_default();

    let mut devices = Vec::new();
    if let Ok(serde_json::Value::Array(items)) =
        serde_json::from_str::<serde_json::Value>(&raw_json)
    {
        for item in items {
            let name = item
                .get("name")
                .and_then(|v| v.as_str())
                .unwrap_or("")
                .trim()
                .to_string();
            if name.is_empty() {
                continue;
            }
            let desc = item
                .get("description")
                .and_then(|v| v.as_str())
                .unwrap_or(&name)
                .trim()
                .to_string();
            devices.push(AudioDeviceInfo {
                active: name == active_name,
                name,
                description: if desc.is_empty() {
                    active_name.clone()
                } else {
                    desc
                },
            });
        }
    }
    Ok(devices)
}

/// Switches mpv's active audio output device live (`audio-device`).
#[tauri::command]
pub fn set_audio_device(
    state: State<'_, PlayerState>,
    device_name: String,
) -> Result<(), String> {
    let trimmed = device_name.trim();
    if trimmed.is_empty() {
        return Err("Empty audio device name".to_string());
    }
    state.mpv.set_property_string("audio-device", trimmed)
}

// ─── AF Filter Helpers ───────────────────────────────────

/// Splits an mpv `af` property string at top-level commas, respecting `[...]` and quotes.
fn split_mpv_af_entries(af: &str) -> Vec<String> {
    let mut entries = Vec::new();
    let mut current = String::new();
    let mut bracket_depth: usize = 0;
    let mut in_quote: Option<char> = None;
    let mut escaped = false;

    for ch in af.chars() {
        if escaped {
            current.push(ch);
            escaped = false;
            continue;
        }
        if ch == '\\' && in_quote.is_some() {
            current.push(ch);
            escaped = true;
            continue;
        }
        if let Some(q) = in_quote {
            current.push(ch);
            if ch == q {
                in_quote = None;
            }
            continue;
        }
        match ch {
            '\'' | '"' => {
                in_quote = Some(ch);
                current.push(ch);
            }
            '[' => {
                bracket_depth += 1;
                current.push(ch);
            }
            ']' => {
                bracket_depth = bracket_depth.saturating_sub(1);
                current.push(ch);
            }
            ',' if bracket_depth == 0 => {
                let trimmed = current.trim();
                if !trimmed.is_empty() {
                    entries.push(trimmed.to_string());
                }
                current.clear();
            }
            _ => current.push(ch),
        }
    }
    let trimmed = current.trim();
    if !trimmed.is_empty() {
        entries.push(trimmed.to_string());
    }
    entries
}

/// Checks whether an mpv `af` filter entry references legacy SOFA/sofalizer.
fn is_sofa_entry(entry: &str) -> bool {
    entry.to_ascii_lowercase().contains("sofa")
}

/// Strips any legacy `sofa` entries from an mpv `af` string while preserving all other filters.
pub(crate) fn strip_sofa_from_af(af: &str) -> String {
    split_mpv_af_entries(af)
        .into_iter()
        .filter(|entry| !is_sofa_entry(entry))
        .collect::<Vec<_>>()
        .join(",")
}

// ─── Venue Immersion 360° (Built-in FFmpeg Spatial DSP) ──

#[derive(serde::Serialize, Clone)]
pub struct VenueImmersionStatus {
    /// Active preset: `"off"`, `"studio"`, `"hall"`, or `"dome"`.
    pub preset: String,
    /// Display label for MediaInfo & OSD.
    pub label: String,
}

fn is_venue_entry(entry: &str) -> bool {
    let lower = entry.to_ascii_lowercase();
    lower.contains("surround=chl_out=") || lower.contains("crossfeed=strength=")
}

pub(crate) fn read_venue_label_from_af(af: &str) -> String {
    let lower = af.to_ascii_lowercase();
    if lower.contains("crossfeed=strength=0.35") {
        "Venue Immersion: Studio (35% / 15%)".to_string()
    } else if lower.contains("crossfeed=strength=0.55") {
        "Venue Immersion: Hall (65% / 40%)".to_string()
    } else if lower.contains("crossfeed=strength=0.75") {
        "Venue Immersion: Dome 7.1.4 (90% / 85%)".to_string()
    } else {
        String::new()
    }
}

fn read_venue_status_from_af(af: &str) -> VenueImmersionStatus {
    let lower = af.to_ascii_lowercase();
    if lower.contains("crossfeed=strength=0.35") {
        VenueImmersionStatus {
            preset: "studio".to_string(),
            label: "Venue Immersion: Studio".to_string(),
        }
    } else if lower.contains("crossfeed=strength=0.55") {
        VenueImmersionStatus {
            preset: "hall".to_string(),
            label: "Venue Immersion: Hall".to_string(),
        }
    } else if lower.contains("crossfeed=strength=0.75") {
        VenueImmersionStatus {
            preset: "dome".to_string(),
            label: "Venue Immersion: Dome 7.1.4".to_string(),
        }
    } else {
        VenueImmersionStatus {
            preset: "off".to_string(),
            label: "OFF".to_string(),
        }
    }
}

fn remove_spatial_filters(af: &str) -> String {
    split_mpv_af_entries(af)
        .into_iter()
        .filter(|e| !is_sofa_entry(e) && !is_venue_entry(e))
        .collect::<Vec<_>>()
        .join(",")
}

#[tauri::command]
pub fn get_venue_immersion(
    state: State<'_, PlayerState>,
) -> Result<VenueImmersionStatus, String> {
    let af = state.mpv.get_property_string("af").unwrap_or_default();
    Ok(read_venue_status_from_af(&af))
}

#[tauri::command]
pub fn set_venue_immersion(
    state: State<'_, PlayerState>,
    preset: String,
) -> Result<VenueImmersionStatus, String> {
    let current_af = state.mpv.get_property_string("af").unwrap_or_default();
    let base_af = remove_spatial_filters(&current_af);
    let key = preset.trim().to_ascii_lowercase();

    let (entry, status) = match key.as_str() {
        "studio" => (
            Some("lavfi=[surround=chl_out=5.1:level_in=1:level_out=1:lfe_low=150:angle=60,crossfeed=strength=0.35:range=0.45:level_in=0.9:level_out=0.95]"),
            VenueImmersionStatus {
                preset: "studio".to_string(),
                label: "Venue Immersion: Studio".to_string(),
            },
        ),
        "hall" => (
            Some("lavfi=[surround=chl_out=7.1:level_in=1:level_out=1:lfe_low=150:angle=90,crossfeed=strength=0.55:range=0.65:level_in=0.88:level_out=0.95]"),
            VenueImmersionStatus {
                preset: "hall".to_string(),
                label: "Venue Immersion: Hall".to_string(),
            },
        ),
        "dome" => (
            Some("lavfi=[surround=chl_out=7.1:level_in=1:level_out=1:lfe_low=150:angle=120,crossfeed=strength=0.75:range=0.85:level_in=0.85:level_out=0.95]"),
            VenueImmersionStatus {
                preset: "dome".to_string(),
                label: "Venue Immersion: Dome 7.1.4".to_string(),
            },
        ),
        _ => (
            None,
            VenueImmersionStatus {
                preset: "off".to_string(),
                label: "OFF".to_string(),
            },
        ),
    };

    let next_af = match (base_af.trim().is_empty(), entry) {
        (true, None) => String::new(),
        (false, None) => base_af,
        (true, Some(e)) => e.to_string(),
        (false, Some(e)) => format!("{},{e}", base_af.trim()),
    };

    state.mpv.set_property_string("af", &next_af)?;
    Ok(status)
}

// ─── Blu-ray / DVD ISO & GLSL Shaders ────────────────────

/// Opens a Blu-ray, DVD-Video, or DVD-Audio disc image (`.iso`), folder (`BDMV`/`VIDEO_TS`/`AUDIO_TS`),
/// or physical optical drive using mpv v0.42's native menu navigation (`bd://menu`, `dvd://menu`, `dvda://`).
#[tauri::command]
pub fn open_disc_iso(
    state: State<'_, PlayerState>,
    path: String,
    disc_type: String,
) -> Result<(), String> {
    let trimmed = path.trim();
    if trimmed.is_empty() {
        return Err("Empty disc path".to_string());
    }
    let mpv = &state.mpv;
    let _ = mpv.set_property_string("disc-menu", "yes");
    match disc_type.trim().to_ascii_lowercase().as_str() {
        "bluray" | "bd" => {
            // Interactive menus break with large readahead buffers; disable cache so discnav jumps immediately.
            let _ = mpv.set_property_string("cache", "no");
            let _ = mpv.set_property_string("demuxer-readahead-secs", "0");
            mpv.set_property_string("bluray-device", trimmed)?;
            if mpv.command("loadfile bd://menu").is_err() {
                mpv.command("loadfile bd://longest")
            } else {
                Ok(())
            }
        }
        "dvd" => {
            // Interactive DVD menus stall/ignore `discnav select` when 60s of the looping menu is cached ahead.
            let _ = mpv.set_property_string("cache", "no");
            let _ = mpv.set_property_string("demuxer-readahead-secs", "0");
            mpv.set_property_string("dvd-device", trimmed)?;
            if mpv.command("loadfile dvd://menu").is_err() {
                mpv.command("loadfile dvd://longest")
            } else {
                Ok(())
            }
        }
        "dvda" | "dvd-audio" => {
            let _ = mpv.set_property_string("cache", "no");
            let _ = mpv.set_property_string("demuxer-readahead-secs", "0");
            mpv.set_property_string("dvda-device", trimmed)?;
            mpv.command("loadfile dvda://")
        }
        other => Err(format!("Unsupported disc type: {}", other)),
    }
}

/// Sends an interactive DVD-Video / Blu-ray HDMV / BD-J menu navigation command via mpv's `discnav`.
/// Supports optional normalized `(x, y)` coordinates (`0.0..=1.0` of the video surface) for `mouse-move` / `mouse-click`.
#[tauri::command]
pub fn send_disc_nav(
    state: State<'_, PlayerState>,
    action: String,
    x: Option<f64>,
    y: Option<f64>,
) -> Result<String, String> {
    let nav = match action.trim().to_ascii_lowercase().as_str() {
        "up" => "up",
        "down" => "down",
        "left" => "left",
        "right" => "right",
        "select" | "enter" | "ok" => "select",
        "menu" | "root" => "menu",
        "title" | "title-menu" => "title-menu",
        "popup" => "popup",
        "audio-menu" => "audio-menu",
        "sub-menu" => "sub-menu",
        "angle-menu" => "angle-menu",
        "up-menu" => "up-menu",
        "prev" | "back" => "prev",
        "red" => "red",
        "green" => "green",
        "yellow" => "yellow",
        "blue" => "blue",
        "mouse-move" => "mouse-move",
        "mouse-click" => "mouse-click",
        other => return Err(format!("Unsupported discnav action: {}", other)),
    };
    let _ = state.mpv.set_property_string("disc-menu", "yes");
    let cmd = if matches!(nav, "mouse-move" | "mouse-click") {
        let osd_w = state.mpv.get_property_double("osd-width").unwrap_or(1280.0).max(1.0);
        let osd_h = state.mpv.get_property_double("osd-height").unwrap_or(720.0).max(1.0);
        let px = x.unwrap_or(-1.0);
        let py = y.unwrap_or(-1.0);
        let sx = if px >= 0.0 && px <= 1.0 { px * osd_w } else { px };
        let sy = if py >= 0.0 && py <= 1.0 { py * osd_h } else { py };
        format!("discnav {nav} {sx:.1} {sy:.1}")
    } else {
        format!("discnav {nav}")
    };
    state.mpv.command(&cmd)?;
    let active = state.mpv.get_property_string("disc-menu-active").unwrap_or_default();
    Ok(format!("{nav} (menu={})", if active.is_empty() { "?" } else { &active }))
}

/// Returns whether an interactive DVD/Blu-ray disc menu is currently active, and auto-reserves
/// bottom video margin so the player controls never cover DVD/BD menu buttons (VLC-style).
#[tauri::command]
pub fn get_disc_menu_state(state: State<'_, PlayerState>) -> bool {
    let active = state.mpv.get_property_string("disc-menu-active").unwrap_or_default() == "yes";
    let target_margin = if active { "0.14" } else { "0" };
    let cur = state.mpv.get_property_string("video-margin-ratio-bottom").unwrap_or_default();
    if cur != target_margin {
        let _ = state.mpv.set_property_string("video-margin-ratio-bottom", target_margin);
    }
    active
}

/// Toggles horizontal (`hflip`) or vertical (`vflip`) video flip using mpv's video filter list.
#[tauri::command]
pub fn toggle_video_flip(
    state: State<'_, PlayerState>,
    axis: String,
) -> Result<(), String> {
    let filter = match axis.trim().to_ascii_lowercase().as_str() {
        "h" | "hflip" | "horizontal" => "hflip",
        "v" | "vflip" | "vertical" => "vflip",
        other => return Err(format!("Unsupported flip axis: {}", other)),
    };
    state.mpv.command(&format!("vf toggle {filter}"))
}

/// Cycles mpv's built-in A–B loop state (`off` -> `set A` -> `set B` -> `clear`) and returns `[A, B]`.
#[tauri::command]
pub fn cycle_ab_loop(
    state: State<'_, PlayerState>,
) -> Result<(String, String), String> {
    state.mpv.command("ab-loop")?;
    let a = state.mpv.get_property_string("ab-loop-a").unwrap_or_default();
    let b = state.mpv.get_property_string("ab-loop-b").unwrap_or_default();
    Ok((a, b))
}

/// Live cache and demuxer telemetry for MediaInfo display.
#[derive(serde::Serialize, Clone)]
pub struct StreamTelemetry {
    pub cache_duration_secs: f64,
    pub cache_bytes: f64,
    pub cache_speed_bps: f64,
    pub buffering_pct: f64,
    pub media_title: String,
    pub av_sync_ms: f64,
}

#[tauri::command]
pub fn get_stream_telemetry(
    state: State<'_, PlayerState>,
) -> Result<StreamTelemetry, String> {
    let mpv = &state.mpv;
    let media_title = ["media-title", "metadata/by-key/title", "filename"]
        .iter()
        .find_map(|prop| {
            mpv.get_property_string(prop)
                .ok()
                .map(|s| s.trim().to_string())
                .filter(|s| !s.is_empty() && s != "N/A")
        })
        .unwrap_or_default();
    Ok(StreamTelemetry {
        cache_duration_secs: mpv.get_property_double("demuxer-cache-duration").unwrap_or(0.0),
        cache_bytes: mpv.get_property_double("demuxer-cache-state/fw-bytes").unwrap_or(0.0),
        cache_speed_bps: mpv.get_property_double("cache-speed").unwrap_or(0.0),
        buffering_pct: mpv.get_property_double("cache-buffering-state").unwrap_or(100.0),
        media_title,
        av_sync_ms: mpv.get_property_double("avsync").unwrap_or(0.0) * 1000.0,
    })
}

/// Extracts filename from an HTTP Content-Disposition header value.
fn parse_content_disposition_filename(header: &str) -> Option<String> {
    for part in header.split(';') {
        let p = part.trim();
        let lower = p.to_ascii_lowercase();
        if let Some(rest) = lower.strip_prefix("filename*=") {
            let orig_val = &p[10..];
            let cleaned = orig_val.trim().trim_matches('"');
            let encoded = cleaned.split("''").nth(1).unwrap_or(cleaned);
            if let Ok(decoded) = urlencoding_decode(encoded) {
                if !decoded.trim().is_empty() {
                    return Some(decoded.trim().to_string());
                }
            }
            let _ = rest;
        } else if lower.starts_with("filename=") {
            let val = p[9..].trim().trim_matches('"').trim_matches('\'');
            if !val.is_empty() {
                return Some(val.to_string());
            }
        }
    }
    None
}

fn urlencoding_decode(s: &str) -> Result<String, ()> {
    let mut out = Vec::with_capacity(s.len());
    let bytes = s.as_bytes();
    let mut i = 0;
    while i < bytes.len() {
        if bytes[i] == b'%' && i + 2 < bytes.len() {
            if let Ok(hex) = std::str::from_utf8(&bytes[i + 1..i + 3]) {
                if let Ok(v) = u8::from_str_radix(hex, 16) {
                    out.push(v);
                    i += 3;
                    continue;
                }
            }
        }
        out.push(bytes[i]);
        i += 1;
    }
    String::from_utf8(out).map_err(|_| ())
}

/// Extracts a ClearKey hex decryption key from `drmLicense=kid:key` if present.
fn extract_clearkey_hex(pipe_params: &str) -> Option<String> {
    for pair in pipe_params.split('&') {
        let p = pair.trim();
        if let Some(val) = p
            .strip_prefix("drmLicense=")
            .or_else(|| p.strip_prefix("drmlicense="))
        {
            if let Some((_kid, key)) = val.split_once(':') {
                let k = key.trim();
                if k.len() == 32 && k.chars().all(|c| c.is_ascii_hexdigit()) {
                    return Some(k.to_ascii_lowercase());
                }
            }
        }
    }
    None
}

/// Opens a network stream URL (HLS `.m3u8`, DASH `.mpd`, HTTP, HTTPS, RTMP, RTSP) or local `.m3u8` / `.m3u` index.
/// Attempts ClearKey `cenc_decryption_key` via `demuxer-lavf-o` when present, falls back to direct URL,
/// probes HTTP Content-Disposition for embedded filename, and emits `"mpv-playback-error"` if all attempts fail.
pub(super) fn build_ytdl_raw_options() -> String {
    let mut parts: Vec<String> = Vec::new();
    if let Ok(cfg_dir) = super::types::get_config_dir() {
        let cookies_path = cfg_dir.join("cookies.txt");
        if cookies_path.is_file() {
            if let Ok(meta) = std::fs::metadata(&cookies_path) {
                if meta.len() > 0 {
                    let norm = cookies_path.to_string_lossy().replace('\\', "/");
                    parts.push(format!("cookies={norm}"));
                }
            }
        }
    }
    #[cfg(windows)]
    let has_node = std::path::Path::new(r"C:\Program Files\nodejs\node.exe").is_file();
    #[cfg(not(windows))]
    let has_node = std::path::Path::new("/usr/bin/node").is_file()
        || std::path::Path::new("/usr/local/bin/node").is_file()
        || std::env::var_os("PATH")
            .map(|p| std::env::split_paths(&p).any(|d| d.join("node").is_file()))
            .unwrap_or(false);
    if has_node {
        parts.push("js-runtimes=node".to_string());
    }
    // Allow yt-dlp to fetch its official JS challenge solver component (yt-dlp-ejs).
    parts.push("remote-components=ejs:github".to_string());
    // Avoid YouTube HTTP 403 on libcurl/VISIONOS DASH audio streams.
    parts.push("extractor-args=youtube:player_client=default".to_string());
    parts.join(",")
}

#[cfg(target_os = "linux")]
fn is_youtube_url(url: &str) -> bool {
    let lower = url.to_ascii_lowercase();
    lower.contains("youtube.com/")
        || lower.contains("youtu.be/")
        || lower.contains("youtube-nocookie.com/")
}

#[cfg(target_os = "linux")]
fn find_ytdlp_linux() -> Option<std::path::PathBuf> {
    // Prefer user-local yt-dlp (~/.local/bin/yt-dlp) over potentially stale distro apt builds.
    if let Ok(home) = std::env::var("HOME") {
        let local_bin = std::path::PathBuf::from(home).join(".local/bin/yt-dlp");
        if local_bin.is_file() {
            return Some(local_bin);
        }
    }
    let usr_local = std::path::PathBuf::from("/usr/local/bin/yt-dlp");
    if usr_local.is_file() {
        return Some(usr_local);
    }
    if let Some(paths) = std::env::var_os("PATH") {
        for dir in std::env::split_paths(&paths) {
            let candidate = dir.join("yt-dlp");
            if candidate.is_file() {
                return Some(candidate);
            }
        }
    }
    let usr_bin = std::path::PathBuf::from("/usr/bin/yt-dlp");
    if usr_bin.is_file() {
        return Some(usr_bin);
    }
    None
}

#[cfg(target_os = "linux")]
struct ResolvedYoutubeStream {
    video_url: String,
    audio_url: Option<String>,
    user_agent: Option<String>,
    header_fields: Vec<String>,
    title: Option<String>,
}

#[cfg(target_os = "linux")]
fn run_ytdlp_attempt(
    bin: &std::path::Path,
    url: &str,
    format_spec: &str,
    extra_args: &[&str],
    cookies_path: Option<&std::path::Path>,
    has_node: bool,
) -> Result<ResolvedYoutubeStream, String> {
    let mut cmd = std::process::Command::new(bin);
    // Strip AppImage runtime library/Python env vars so external yt-dlp never crashes
    // with "<no Python frame>" or ABI mismatches when launched from an AppImage.
    cmd.env_remove("LD_LIBRARY_PATH")
        .env_remove("LD_PRELOAD")
        .env_remove("PYTHONHOME")
        .env_remove("PYTHONPATH");
    if has_node {
        cmd.arg("--js-runtimes").arg("node");
    }
    cmd.arg("--remote-components").arg("ejs:github");
    if let Some(cp) = cookies_path {
        cmd.arg("--cookies").arg(cp);
    }
    cmd.arg("--no-playlist")
        .arg("-f")
        .arg(format_spec)
        .arg("-J");
    for arg in extra_args {
        cmd.arg(arg);
    }
    cmd.arg(url);

    let output = cmd
        .output()
        .map_err(|e| format!("Failed to run yt-dlp ({}): {e}", bin.display()))?;
    if !output.status.success() {
        let stderr = String::from_utf8_lossy(&output.stderr).trim().to_string();
        return Err(if stderr.is_empty() {
            format!("yt-dlp exited with status {}", output.status)
        } else {
            stderr
        });
    }
    let json: serde_json::Value = serde_json::from_slice(&output.stdout)
        .map_err(|e| format!("Failed to parse yt-dlp JSON: {e}"))?;

    let title = json
        .get("title")
        .and_then(|v| v.as_str())
        .map(|s| s.to_string());

    let extract_headers = |obj: &serde_json::Value| -> (Option<String>, Vec<String>) {
        let mut ua = None;
        let mut fields = Vec::new();
        if let Some(hdrs) = obj.get("http_headers").and_then(|v| v.as_object()) {
            for (k, v) in hdrs {
                if let Some(vs) = v.as_str() {
                    if k.eq_ignore_ascii_case("user-agent") {
                        ua = Some(vs.to_string());
                    } else if k.eq_ignore_ascii_case("referer")
                        || k.eq_ignore_ascii_case("origin")
                        || k.eq_ignore_ascii_case("accept-language")
                    {
                        fields.push(format!("{k}: {vs}"));
                    }
                }
            }
        }
        (ua, fields)
    };

    if let Some(req) = json.get("requested_formats").and_then(|v| v.as_array()) {
        if !req.is_empty() {
            let video_url = req[0]
                .get("url")
                .and_then(|v| v.as_str())
                .ok_or_else(|| "Missing video stream URL in yt-dlp JSON".to_string())?
                .to_string();
            let audio_url = req
                .get(1)
                .and_then(|f| f.get("url"))
                .and_then(|v| v.as_str())
                .map(|s| s.to_string());
            let (user_agent, header_fields) = extract_headers(&req[0]);
            return Ok(ResolvedYoutubeStream {
                video_url,
                audio_url,
                user_agent,
                header_fields,
                title,
            });
        }
    }

    let video_url = json
        .get("url")
        .and_then(|v| v.as_str())
        .ok_or_else(|| "yt-dlp returned no playable stream URL".to_string())?
        .to_string();
    let (user_agent, header_fields) = extract_headers(&json);
    Ok(ResolvedYoutubeStream {
        video_url,
        audio_url: None,
        user_agent,
        header_fields,
        title,
    })
}

#[cfg(target_os = "linux")]
fn resolve_youtube_with_ytdlp(url: &str) -> Result<ResolvedYoutubeStream, String> {
    let bin = find_ytdlp_linux()
        .ok_or_else(|| "yt-dlp not found on system (install yt-dlp to play YouTube URLs)".to_string())?;
    let cookies_path = super::types::get_config_dir()
        .ok()
        .map(|d| d.join("cookies.txt"))
        .filter(|p| p.is_file() && std::fs::metadata(p).map(|m| m.len() > 0).unwrap_or(false))
        .or_else(|| {
            std::env::var_os("HOME")
                .map(|h| std::path::PathBuf::from(h).join(".local/share/l-mpv/config/cookies.txt"))
                .filter(|p| p.is_file() && std::fs::metadata(p).map(|m| m.len() > 0).unwrap_or(false))
        });
    let has_node = std::path::Path::new("/usr/bin/node").is_file()
        || std::path::Path::new("/usr/local/bin/node").is_file()
        || std::env::var_os("PATH")
            .map(|p| std::env::split_paths(&p).any(|d| d.join("node").is_file()))
            .unwrap_or(false);
    crate::logging::log_info(
        "yt-dlp",
        &format!(
            "bin={} cookies={:?} has_node={} url={}",
            bin.display(),
            cookies_path,
            has_node,
            url
        ),
    );

    let attempts: &[(&str, &[&str])] = &[
        ("bv*+ba/b", &[]),
        ("best[ext=mp4]/best", &[]),
        (
            "best/bv*+ba",
            &["--extractor-args", "youtube:player_client=android,ios,web"],
        ),
    ];

    let mut last_err = String::new();
    for (fmt, extra) in attempts {
        match run_ytdlp_attempt(&bin, url, fmt, extra, cookies_path.as_deref(), has_node) {
            Ok(urls) => return Ok(urls),
            Err(e) => {
                crate::logging::log_warn("yt-dlp", &format!("format '{fmt}' failed: {e}"));
                last_err = e;
            }
        }
    }
    Err(last_err)
}

#[tauri::command]
pub fn open_stream_url(
    app: tauri::AppHandle,
    state: State<'_, PlayerState>,
    url: String,
) -> Result<(), String> {
    use tauri::Emitter;
    let trimmed = url.trim();
    if trimmed.is_empty() {
        return Err("Empty stream URL".to_string());
    }

    let lower = trimmed.to_ascii_lowercase();
    let is_network = lower.starts_with("http://")
        || lower.starts_with("https://")
        || lower.starts_with("rtmp://")
        || lower.starts_with("rtsp://")
        || lower.starts_with("mms://");
    let is_local_playlist = Path::new(trimmed)
        .extension()
        .and_then(|e| e.to_str())
        .map(|e| e.eq_ignore_ascii_case("m3u8") || e.eq_ignore_ascii_case("m3u"))
        .unwrap_or(false);
    if !is_network && !is_local_playlist {
        return Err("Unsupported URL or stream format (expected http/https/rtsp/rtmp or .m3u8/.m3u)".to_string());
    }

    let (base_url, pipe_params) = if let Some((base, extra)) = trimmed.split_once('|') {
        if base.trim().is_empty() {
            return Err("Invalid stream URL".to_string());
        }
        (base.trim().to_string(), Some(extra.trim().to_string()))
    } else {
        (trimmed.to_string(), None)
    };

    let clearkey_hex = pipe_params
        .as_deref()
        .and_then(extract_clearkey_hex);

    let mpv = &state.mpv;
    let _ = mpv.set_property_string("cache", "yes");
    let _ = mpv.set_property_string("demuxer-readahead-secs", "60");
    let _ = mpv.set_property_string("cache-secs", "60");
    let _ = mpv.set_property_string("aid", "auto");
    let _ = mpv.set_property_string("hls-bitrate", "max");
    let _ = mpv.set_property_string("network-timeout", "30");
    let _ = mpv.set_property_string("force-media-title", "");
    // Ensure a valid universal ytdl-format (avoids "Requested format is not available" on YouTube).
    let cur_fmt = mpv.get_property_string("ytdl-format").unwrap_or_default();
    if cur_fmt.trim().is_empty() || !cur_fmt.contains("best") {
        let _ = mpv.set_property_string("ytdl-format", "bestvideo*+bestaudio/best");
    }
    let ytdl_opts = build_ytdl_raw_options();
    if !ytdl_opts.is_empty() {
        let _ = mpv.set_property_string("ytdl-raw-options", &ytdl_opts);
    }
    if let Some(ref key) = clearkey_hex {
        let _ = mpv.set_property_string(
            "demuxer-lavf-o",
            &format!("reconnect=1,reconnect_streamed=1,reconnect_delay_max=5,cenc_decryption_key={key}"),
        );
    } else {
        let _ = mpv.set_property_string(
            "demuxer-lavf-o",
            "reconnect=1,reconnect_streamed=1,reconnect_delay_max=5",
        );
    }

    let current_af = mpv.get_property_string("af").unwrap_or_default();
    if current_af.to_ascii_lowercase().contains("sofa") {
        let cleaned = strip_sofa_from_af(&current_af);
        let _ = mpv.set_property_string("af", &cleaned);
    }

    // On Linux, libmpv 0.34.1 ships an outdated ytdl_hook.lua that fails on modern
    // YouTube DASH/JS-challenge URLs. Resolve directly via yt-dlp -g and load streams.
    #[cfg(target_os = "linux")]
    if is_youtube_url(&base_url) {
        let mpv_bg = mpv.clone();
        let app_bg = app.clone();
        let url_bg = base_url.clone();
        std::thread::spawn(move || {
            match resolve_youtube_with_ytdlp(&url_bg) {
                Ok(stream) => {
                    if let Some(ref ua) = stream.user_agent {
                        let _ = mpv_bg.set_property_string("user-agent", ua);
                    }
                    if !stream.header_fields.is_empty() {
                        let joined = stream.header_fields.join(",");
                        let _ = mpv_bg.set_property_string("http-header-fields", &joined);
                    }
                    if let Some(ref t) = stream.title {
                        let _ = mpv_bg.set_property_string("force-media-title", t);
                    }
                    let safe_v = escape_mpv_path(&stream.video_url);
                    let _ = mpv_bg.command("playlist-clear");
                    let _ = mpv_bg.set_property_string("ytdl", "no");
                    let load_res = mpv_bg.command(&format!("loadfile \"{}\" replace", safe_v));
                    if load_res.is_ok() {
                        if let Some(ref a_url) = stream.audio_url {
                            let safe_a = escape_mpv_path(a_url);
                            std::thread::sleep(std::time::Duration::from_millis(250));
                            let _ = mpv_bg.command(&format!("audio-add \"{}\" select", safe_a));
                        }
                        // Confirm playback actually starts instead of silently dropping to empty screen
                        let mut started = false;
                        for _ in 0..24 {
                            std::thread::sleep(std::time::Duration::from_millis(250));
                            let idle = mpv_bg
                                .get_property_string("idle-active")
                                .unwrap_or_default();
                            if idle == "yes" {
                                break;
                            }
                            if mpv_bg.get_property_double("time-pos").unwrap_or(-1.0) >= 0.0 {
                                started = true;
                                break;
                            }
                        }
                        if !started {
                            let _ = app_bg.emit(
                                "mpv-playback-error",
                                "YouTube stream resolved but failed to open in mpv (check logs/mpv.log).".to_string(),
                            );
                        }
                    } else if let Err(e) = load_res {
                        let _ = app_bg.emit(
                            "mpv-playback-error",
                            format!("Failed to load resolved YouTube stream: {e}"),
                        );
                    }
                    let _ = mpv_bg.set_property_string("ytdl", "yes");
                }
                Err(err) => {
                    let low = err.to_ascii_lowercase();
                    if low.contains("sign in to confirm")
                        || low.contains("not a bot")
                        || low.contains("use --cookies")
                        || low.contains("cookies are no longer valid")
                    {
                        let _ = app_bg.emit("mpv-cookies-required", url_bg);
                    }
                    crate::logging::log_error("yt-dlp", &err);
                    let picked = err
                        .lines()
                        .find(|l| l.to_ascii_lowercase().contains("error:"))
                        .or_else(|| err.lines().find(|l| !l.trim().is_empty() && !l.contains("<no Python frame>")))
                        .unwrap_or(&err);
                    let short: String = picked.trim().chars().take(180).collect();
                    let _ = app_bg.emit(
                        "mpv-playback-error",
                        format!("YouTube resolver error: {short}"),
                    );
                }
            }
        });
        return Ok(());
    }

    let safe = escape_mpv_path(&base_url);
    let _ = mpv.command("playlist-clear");
    mpv.command(&format!("loadfile \"{}\" replace", safe))?;

    // Background HEAD probe to extract embedded filename from Content-Disposition
    if lower.starts_with("http://") || lower.starts_with("https://") {
        let probe_url = base_url.clone();
        let mpv_meta = mpv.clone();
        tauri::async_runtime::spawn(async move {
            if let Ok(client) = reqwest::Client::builder()
                .timeout(std::time::Duration::from_secs(3))
                .build()
            {
                if let Ok(resp) = client.head(&probe_url).send().await {
                    if let Some(cd) = resp
                        .headers()
                        .get(reqwest::header::CONTENT_DISPOSITION)
                        .and_then(|v| v.to_str().ok())
                    {
                        if let Some(fname) = parse_content_disposition_filename(cd) {
                            let _ = mpv_meta.set_property_string("force-media-title", &fname);
                        }
                    }
                }
            }
        });
    }

    // Monitor async playback; if ClearKey attempt fails, retry once without cenc_decryption_key,
    // then surface a clear error OSD if still failing.
    let mpv_clone = mpv.clone();
    let app_clone = app.clone();
    let had_clearkey = clearkey_hex.is_some();
    std::thread::spawn(move || {
        std::thread::sleep(std::time::Duration::from_millis(700));
        let mut retried_plain = false;
        for _ in 0..32 {
            let idle = mpv_clone
                .get_property_string("idle-active")
                .unwrap_or_default();
            if idle == "yes" {
                if had_clearkey && !retried_plain {
                    retried_plain = true;
                    let _ = app_clone.emit(
                        "mpv-playback-error",
                        "ClearKey attempt failed — retrying direct stream...".to_string(),
                    );
                    let _ = mpv_clone.set_property_string(
                        "demuxer-lavf-o",
                        "reconnect=1,reconnect_streamed=1,reconnect_delay_max=5",
                    );
                    let safe_retry = escape_mpv_path(&base_url);
                    let _ = mpv_clone.command(&format!("loadfile \"{}\" replace", safe_retry));
                    std::thread::sleep(std::time::Duration::from_millis(900));
                    continue;
                }
                let mut needs_cookies = false;
                let mut format_error = false;
                if let Ok(log_bytes) = std::fs::read(crate::logging::get_logs_dir().join("mpv.log")) {
                    let start = log_bytes.len().saturating_sub(8192);
                    let tail = String::from_utf8_lossy(&log_bytes[start..]).to_ascii_lowercase();
                    if tail.contains("sign in to confirm")
                        || tail.contains("not a bot")
                        || tail.contains("use --cookies")
                        || tail.contains("cookies are no longer valid")
                    {
                        needs_cookies = true;
                    }
                    if tail.contains("requested format is not available") {
                        format_error = true;
                    }
                }
                if format_error && !retried_plain {
                    retried_plain = true;
                    let _ = mpv_clone.set_property_string("ytdl-format", "bestvideo*+bestaudio/best");
                    let safe_retry = escape_mpv_path(&base_url);
                    let _ = mpv_clone.command(&format!("loadfile \"{}\" replace", safe_retry));
                    std::thread::sleep(std::time::Duration::from_millis(900));
                    continue;
                }
                if needs_cookies {
                    let _ = app_clone.emit("mpv-cookies-required", base_url.clone());
                }
                let reason = if needs_cookies {
                    "YouTube requested sign-in / cookies — paste your cookies.txt in the modal to retry.".to_string()
                } else if had_clearkey {
                    format!(
                        "Stream failed (ClearKey + direct fallback exhausted; Widevine/PlayReady DRM unsupported): {}",
                        base_url
                    )
                } else {
                    format!("Failed to play stream (HTTP error, unreachable host, or unsupported DRM): {}", base_url)
                };
                let _ = app_clone.emit("mpv-playback-error", reason);
                return;
            }
            let pos = mpv_clone.get_property_double("time-pos").unwrap_or(-1.0);
            if pos >= 0.0 {
                return;
            }
            std::thread::sleep(std::time::Duration::from_millis(250));
        }
    });

    Ok(())
}

/// Saves user-supplied Netscape `cookies.txt` content to `<portable_dir>/config/cookies.txt`
/// and configures mpv `ytdl-raw-options` to use it immediately.
#[tauri::command]
pub fn save_ytdl_cookies(
    state: State<'_, PlayerState>,
    cookies_text: String,
) -> Result<String, String> {
    let trimmed = cookies_text.trim();
    if trimmed.is_empty() {
        return Err("Cookies text is empty".to_string());
    }
    let cfg_dir = super::types::get_config_dir()?;
    std::fs::create_dir_all(&cfg_dir)
        .map_err(|e| format!("Failed to create config dir: {e}"))?;
    let cookies_path = cfg_dir.join("cookies.txt");
    let content = if trimmed.starts_with("# Netscape HTTP Cookie File") {
        trimmed.to_string()
    } else {
        format!("# Netscape HTTP Cookie File\n{trimmed}\n")
    };
    std::fs::write(&cookies_path, content.as_bytes())
        .map_err(|e| format!("Failed to write cookies.txt: {e}"))?;
    let norm = cookies_path.to_string_lossy().replace('\\', "/");
    let opts = build_ytdl_raw_options();
    let _ = state.mpv.set_property_string("ytdl-raw-options", &opts);
    Ok(norm)
}

/// Returns whether a saved `<portable_dir>/config/cookies.txt` file exists and is non-empty.
#[tauri::command]
pub fn get_ytdl_cookies_status() -> bool {
    super::types::get_config_dir()
        .ok()
        .map(|d| d.join("cookies.txt"))
        .and_then(|p| std::fs::metadata(p).ok())
        .map(|m| m.is_file() && m.len() > 0)
        .unwrap_or(false)
}

/// Removes saved `<portable_dir>/config/cookies.txt` and clears mpv `ytdl-raw-options`.
#[tauri::command]
pub fn clear_ytdl_cookies(state: State<'_, PlayerState>) -> Result<(), String> {
    let cookies_path = super::types::get_config_dir()?.join("cookies.txt");
    if cookies_path.exists() {
        let _ = std::fs::remove_file(&cookies_path);
    }
    let opts = build_ytdl_raw_options();
    let _ = state.mpv.set_property_string("ytdl-raw-options", &opts);
    Ok(())
}

/// Information about a GLSL shader file available in `config/shaders/`.
#[derive(serde::Serialize, Clone)]
pub struct ShaderFileInfo {
    /// Relative path from `config/shaders/` (e.g. `"ArtCNN/ArtCNN_C4F32.glsl"`).
    pub rel_path: String,
    /// Absolute path formatted for mpv.
    pub abs_path: String,
    /// Short display label.
    pub label: String,
    /// Category (`Anime4K`, `FSRCNNX`, `ArtCNN`, `CuNNy`, `Other`).
    pub category: String,
}

/// Lists all `.glsl` / `.hook` shaders inside `<portable_dir>/config/shaders/`.
#[tauri::command]
pub fn list_available_shaders() -> Result<Vec<ShaderFileInfo>, String> {
    let shaders_root = crate::default_shaders::shaders_dir()?;
    if !shaders_root.is_dir() {
        return Ok(Vec::new());
    }
    let mut out = Vec::new();
    fn walk(root: &Path, dir: &Path, out: &mut Vec<ShaderFileInfo>) {
        let Ok(entries) = std::fs::read_dir(dir) else { return };
        for entry in entries.flatten() {
            let p = entry.path();
            if p.is_dir() {
                walk(root, &p, out);
            } else if p.is_file() {
                let ext = p
                    .extension()
                    .and_then(|e| e.to_str())
                    .map(|e| e.to_ascii_lowercase())
                    .unwrap_or_default();
                if ext == "glsl" || ext == "hook" {
                    let rel = p
                        .strip_prefix(root)
                        .unwrap_or(&p)
                        .to_string_lossy()
                        .replace('\\', "/");
                    let abs = p.to_string_lossy().replace('\\', "/");
                    let label = p
                        .file_stem()
                        .and_then(|s| s.to_str())
                        .unwrap_or(&rel)
                        .to_string();
                    let lower = rel.to_ascii_lowercase();
                    let category = if lower.starts_with("custom/") {
                        "Custom"
                    } else if lower.contains("anime4k") {
                        "Anime4K"
                    } else if lower.contains("fsrcnnx") {
                        "FSRCNNX"
                    } else if lower.contains("artcnn") {
                        "ArtCNN"
                    } else if lower.contains("cunny") {
                        "CuNNy"
                    } else {
                        "Other"
                    }
                    .to_string();
                    out.push(ShaderFileInfo {
                        rel_path: rel,
                        abs_path: abs,
                        label,
                        category,
                    });
                }
            }
        }
    }
    walk(&shaders_root, &shaders_root, &mut out);
    out.sort_by(|a, b| a.rel_path.cmp(&b.rel_path));
    Ok(out)
}

/// Copies user-selected `.glsl` / `.hook` files into `<portable_dir>/config/shaders/Custom/`
/// and returns the updated shader list.
#[tauri::command]
pub fn import_shader_files(paths: Vec<String>) -> Result<Vec<ShaderFileInfo>, String> {
    let custom_dir = crate::default_shaders::shaders_dir()?.join("Custom");
    std::fs::create_dir_all(&custom_dir)
        .map_err(|e| format!("Failed to create Custom shaders folder: {e}"))?;
    for raw in paths {
        let src = PathBuf::from(raw.trim());
        if !src.is_file() {
            continue;
        }
        let ext = src
            .extension()
            .and_then(|e| e.to_str())
            .map(|e| e.to_ascii_lowercase())
            .unwrap_or_default();
        if ext != "glsl" && ext != "hook" {
            continue;
        }
        if let Some(name) = src.file_name() {
            let dst = custom_dir.join(name);
            let _ = std::fs::copy(&src, &dst);
        }
    }
    list_available_shaders()
}

/// Returns the active user GLSL shader path from mpv's `glsl-shaders` (ignoring internal `floating_glass.glsl`).
#[tauri::command]
pub fn get_active_shader(state: State<'_, PlayerState>) -> Result<String, String> {
    let raw = state.mpv.get_property_string("glsl-shaders").unwrap_or_default();
    let user_shader = raw
        .split(';')
        .map(|s| s.trim().replace('\\', "/"))
        .find(|s| !s.is_empty() && !s.to_ascii_lowercase().contains("floating_glass.glsl"))
        .unwrap_or_default();
    Ok(user_shader)
}

/// Applies a single GLSL shader (preserving internal `floating_glass.glsl` if present),
/// or clears all user shaders when `path` is empty.
#[tauri::command]
pub fn set_glsl_shader(
    state: State<'_, PlayerState>,
    path: String,
) -> Result<(), String> {
    let existing = state.mpv.get_property_string("glsl-shaders").unwrap_or_default();
    let glass_entries: Vec<String> = existing
        .split(';')
        .map(|s| s.trim().to_string())
        .filter(|s| !s.is_empty() && s.to_ascii_lowercase().contains("floating_glass.glsl"))
        .collect();

    let trimmed = path.trim().replace('\\', "/");
    let mut next_entries = Vec::new();
    if !trimmed.is_empty() {
        next_entries.push(trimmed);
    }
    next_entries.extend(glass_entries);
    state
        .mpv
        .set_property_string("glsl-shaders", &next_entries.join(";"))
}

/// Switches subtitle track by ID.
/// If `track_id <= 0`, subtitles are completely disabled (`sid = "no"`).
#[tauri::command]
pub fn set_subtitle_track(
    state: State<'_, PlayerState>,
    track_id: i64,
) -> Result<(), String> {
    if track_id <= 0 {
        state.mpv.set_property_string("sid", "no")
    } else {
        state
            .mpv
            .set_property_string("sid", &track_id.to_string())
    }
}

/// Disables subtitles.
#[tauri::command]
pub fn disable_subtitles(
    state: State<'_, PlayerState>,
) -> Result<(), String> {
    state.mpv.set_property_string("sid", "no")
}

/// Subtitle timing offset (seconds, + — later, - — earlier).
/// Positive value delays cue display.
#[tauri::command]
pub fn set_sub_delay(
    state: State<'_, PlayerState>,
    delay: f64,
) -> Result<(), String> {
    state.mpv.set_property_double("sub-delay", delay)
}

/// Current subtitle timing offset in seconds.
#[tauri::command]
pub fn get_sub_delay(
    state: State<'_, PlayerState>,
) -> Result<f64, String> {
    state.mpv.get_property_double("sub-delay")
}

/// Loads an external subtitle file (Hotload).
///
/// Two-step approach: `sub-add cached` + manual `sid` switch.
#[tauri::command]
pub fn load_subtitle_file(
    state: State<'_, PlayerState>,
    path: String,
) -> Result<(), String> {
    let safe_path = escape_mpv_path(&path);

    // Step 1: add subtitles without immediate switching
    state.mpv.command(&format!(
        "sub-add \"{}\" cached",
        safe_path
    ))?;

    // Step 2: locate ID of newly added subtitles and activate them
    let updated_count = state
        .mpv
        .get_property_double("track-list/count")
        .unwrap_or(0.0) as i64;

    for i in (0..updated_count).rev() {
        let t_type = state
            .mpv
            .get_property_string(&format!(
                "track-list/{}/type",
                i
            ))
            .unwrap_or_default();
        if t_type == "sub" {
            if let Ok(id) =
                state.mpv.get_property_double(&format!(
                    "track-list/{}/id",
                    i
                ))
            {
                let _ = state.mpv.set_property_string(
                    "sid",
                    &(id as i64).to_string(),
                );
                break;
            }
        }
    }

    Ok(())
}

/// Hot-loads an external audio file (hotload audio) with automatic selection.
///
/// Uses a two-step approach (similar to `load_external_tracks_internal`):
/// 1. Add audio track with `cached` flag — this does NOT reset the video pipeline.
/// 2. Locate the added track's ID in `track-list` and switch `aid` manually.
///
/// The `select` flag triggers a full demuxer rebuild in wid mode,
/// which causes video frame loss.
#[tauri::command]
pub fn load_audio_file(
    state: State<'_, PlayerState>,
    path: String,
) -> Result<(), String> {
    println!(
        "[L-MPV] Вызван load_audio_file с путем: {}",
        path
    );
    let safe_path = escape_mpv_path(&path);

    // Step 1: add track without immediate switching
    state.mpv.command(&format!(
        "audio-add \"{}\" auto",
        safe_path
    ))?;

    // Step 2: locate ID of newly added track and activate it
    let updated_count = state
        .mpv
        .get_property_double("track-list/count")
        .unwrap_or(0.0) as i64;

    for i in (0..updated_count).rev() {
        let t_type = state
            .mpv
            .get_property_string(&format!(
                "track-list/{}/type",
                i
            ))
            .unwrap_or_default();
        if t_type == "audio" {
            if let Ok(id) =
                state.mpv.get_property_double(&format!(
                    "track-list/{}/id",
                    i
                ))
            {
                let aid = id as i64;
                state.ebu128.before_audio_change(&state.mpv, aid);
                if let Err(err) = state.mpv.set_audio_track_synced(aid) {
                    crate::logging::log_warn(
                        "tracks",
                        &format!("Failed to select hot-loaded audio track id={aid}: {err}"),
                    );
                }
                println!(
                    "[L-MPV] Хотлоад: переключено на \
                     аудиодорожку id={}",
                    aid
                );
                break;
            }
        }
    }

    Ok(())
}

/// Switches video track by ID.
#[tauri::command]
pub fn set_video_track(
    state: State<'_, PlayerState>,
    track_id: i64,
) -> Result<(), String> {
    state
        .mpv
        .set_property_string("vid", &track_id.to_string())
}

/// Returns the list of all available tracks (audio, subtitles, video).
///
/// Ensures instant synchronous availability of embedded tracks: if the mpv
/// demuxer has just started reading the container after `loadfile`, performs
/// an ultra-short adaptive wait (up to 60 ms in 5 ms steps), then atomically
/// captures a snapshot under a single mpv mutex acquisition.
#[tauri::command]
pub fn get_tracks(
    state: State<'_, PlayerState>,
) -> Result<Vec<TrackInfo>, String> {
    let mpv = &state.mpv;
    let mut count = mpv
        .get_property_double("track-list/count")
        .unwrap_or(0.0) as i64;

    // If list is empty while the file is already open in demuxer, wait for
    // embedded tracks readiness (typical MKV/MP4 parsing takes 2-10 ms).
    if count == 0 {
        let current_path =
            mpv.get_property_string("path").unwrap_or_default();
        if !current_path.is_empty() {
            for _ in 0..12 {
                std::thread::sleep(std::time::Duration::from_millis(5));
                count = mpv
                    .get_property_double("track-list/count")
                    .unwrap_or(0.0) as i64;
                if count > 0 {
                    break;
                }
            }
        }
    }

    mpv.get_tracks_snapshot()
}

/// Scans and loads external audio and subtitle tracks for the given media file.
#[tauri::command]
pub fn load_external_tracks_for_file(
    state: State<'_, PlayerState>,
    path: String,
) -> Result<(), String> {
    // Flags are read once here rather than inside each pass.
    let settings = AppSettings::load_portable();
    if !settings.auto_load_tracks {
        return Ok(());
    }
    load_external_tracks_internal(
        &state.mpv,
        std::path::Path::new(&path),
        settings.auto_select_external_audio,
        // Direct call for current file: no generation tracking,
        // validity is checked via matching path in mpv.
        None,
        "",
    )
}

/// Resolves path to the bundled or system FFmpeg executable.
fn resolve_ffmpeg_path() -> Result<PathBuf, String> {
    let exe_dir = get_app_dir()?;
    #[cfg(windows)]
    let candidates = vec![
        exe_dir.join("ffmpeg.exe"),
        exe_dir.join("binaries").join("ffmpeg.exe"),
        PathBuf::from("ffmpeg.exe"),
        PathBuf::from("src-tauri/binaries/ffmpeg.exe"),
        PathBuf::from("Portable-L-MPV/ffmpeg.exe"),
    ];
    #[cfg(not(windows))]
    let candidates = {
        let mut c = vec![
            exe_dir.join("ffmpeg"),
            exe_dir.join("..").join("bin").join("ffmpeg"),
            exe_dir.join("binaries").join("ffmpeg"),
        ];
        if let Some(appdir) = std::env::var_os("APPDIR") {
            c.push(PathBuf::from(appdir).join("usr").join("bin").join("ffmpeg"));
        }
        c
    };
    for candidate in candidates {
        if candidate.exists() {
            return Ok(candidate);
        }
    }
    Ok(PathBuf::from("ffmpeg"))
}

// ─── Track Extraction via FFmpeg ─────────────────────────

/// Progress event payload for FFmpeg track extraction.
#[derive(Clone, serde::Serialize)]
pub struct TrackExtractProgress {
    /// Unique track key (`audio-<id>` or `sub-<id>`).
    pub track_key: String,
    /// Current progress percentage (0..100).
    pub progress: f64,
    /// Operation status (`running`, `completed`, `cancelled`, `error`).
    pub status: String,
}

/// Cancellation controller for an active track extraction process.
struct ActiveExtractControl {
    cancelled: std::sync::Arc<std::sync::atomic::AtomicBool>,
    abort_handle: Option<tokio::task::AbortHandle>,
}

/// Global registry of active track extraction tasks.
static ACTIVE_TRACK_EXTRACTS: OnceLock<
    std::sync::Mutex<std::collections::HashMap<String, ActiveExtractControl>>,
> = OnceLock::new();

/// RAII guard ensuring active extraction entry cleanup.
struct ExtractGuard {
    key: Option<String>,
}

impl Drop for ExtractGuard {
    fn drop(&mut self) {
        if let Some(ref k) = self.key {
            if let Some(map) = ACTIVE_TRACK_EXTRACTS.get() {
                if let Ok(mut guard) = map.lock() {
                    guard.remove(k);
                }
            }
        }
    }
}

/// Emits extraction progress event to the frontend.
fn emit_extract_progress(
    app: &tauri::AppHandle,
    track_key: Option<&String>,
    progress: f64,
    status: &str,
) {
    if let Some(key) = track_key {
        use tauri::Emitter;
        let _ = app.emit(
            "track-extract-progress",
            TrackExtractProgress {
                track_key: key.clone(),
                progress: progress.clamp(0.0, 100.0),
                status: status.to_string(),
            },
        );
    }
}

/// Parses current time position from FFmpeg `-progress pipe:1` output.
fn parse_ffmpeg_progress_secs(line: &str) -> Option<f64> {
    if let Some(val) = line.strip_prefix("out_time=") {
        let trimmed = val.trim();
        if trimmed == "N/A" || trimmed.starts_with('-') {
            return None;
        }
        let mut parts = trimmed.split(':');
        let h: f64 = parts.next()?.parse().ok()?;
        let m: f64 = parts.next()?.parse().ok()?;
        let s: f64 = parts.next()?.parse().ok()?;
        return Some(h * 3600.0 + m * 60.0 + s);
    }
    if let Some(val) = line.strip_prefix("out_time_us=") {
        let us: i64 = val.trim().parse().ok()?;
        if us >= 0 {
            return Some(us as f64 / 1_000_000.0);
        }
    }
    None
}

/// Stores `AbortHandle` of the current FFmpeg task in the global cancel registry.
fn set_active_extract_abort(
    track_key: Option<&String>,
    abort_handle: Option<tokio::task::AbortHandle>,
) {
    if let Some(key) = track_key {
        if let Some(map) = ACTIVE_TRACK_EXTRACTS.get() {
            if let Ok(mut guard) = map.lock() {
                if let Some(ctrl) = guard.get_mut(key) {
                    ctrl.abort_handle = abort_handle;
                }
            }
        }
    }
}

/// Runs FFmpeg asynchronously with progress reading and cancellation support.
#[allow(clippy::too_many_arguments)]
async fn run_ffmpeg_with_progress(
    ffmpeg_path: &Path,
    args: &[String],
    timeout_secs: u64,
    app: &tauri::AppHandle,
    track_key: Option<&String>,
    total_duration_secs: Option<f64>,
    cancel_flag: &std::sync::Arc<std::sync::atomic::AtomicBool>,
    target_path: &str,
) -> Result<(bool, String), String> {
    use std::sync::atomic::Ordering;
    use tokio::io::{AsyncBufReadExt, AsyncReadExt};

    if cancel_flag.load(Ordering::SeqCst) {
        emit_extract_progress(app, track_key, 0.0, "cancelled");
        return Err("Извлечение дорожки отменено пользователем.".to_string());
    }

    let mut cmd = tokio::process::Command::new(ffmpeg_path);
    cmd.args(args);
    cmd.args(["-nostats", "-progress", "pipe:1"]);
    cmd.stdin(std::process::Stdio::null());
    cmd.stdout(std::process::Stdio::piped());
    cmd.stderr(std::process::Stdio::piped());
    cmd.kill_on_drop(true);

    #[cfg(target_os = "windows")]
    {
        const CREATE_NO_WINDOW: u32 = 0x08000000;
        cmd.creation_flags(CREATE_NO_WINDOW);
    }

    let mut child = cmd
        .spawn()
        .map_err(|e| format!("Не удалось запустить FFmpeg: {}", e))?;

    let stdout = child.stdout.take();
    let stderr = child.stderr.take();
    let app_clone = app.clone();
    let key_clone = track_key.cloned();

    let task = tokio::spawn(async move {
        // Drain stderr in a separate task to prevent pipe buffer deadlock.
        let stderr_handle = tokio::spawn(async move {
            let mut buf = String::new();
            if let Some(mut err_pipe) = stderr {
                let _ = err_pipe.read_to_string(&mut buf).await;
            }
            buf
        });

        let mut last_emitted_pct = 0.0_f64;

        if let Some(out_pipe) = stdout {
            let mut lines = tokio::io::BufReader::new(out_pipe).lines();
            while let Ok(Some(line)) = lines.next_line().await {
                if let Some(secs) = parse_ffmpeg_progress_secs(&line) {
                    if let Some(dur) = total_duration_secs {
                        if dur > 0.1 {
                            let pct = ((secs / dur) * 100.0).clamp(1.0, 99.0);
                            if pct >= last_emitted_pct + 0.5 {
                                last_emitted_pct = pct;
                                emit_extract_progress(
                                    &app_clone,
                                    key_clone.as_ref(),
                                    pct,
                                    "running",
                                );
                            }
                        }
                    }
                }
            }
        }

        let status = child
            .wait()
            .await
            .map_err(|e| format!("Ошибка ожидания завершения FFmpeg: {}", e))?;
        let err_log = stderr_handle.await.unwrap_or_default();
        Ok::<(bool, String), String>((status.success(), err_log))
    });

    let abort_handle = task.abort_handle();
    set_active_extract_abort(track_key, Some(abort_handle.clone()));

    let outcome = tokio::time::timeout(
        std::time::Duration::from_secs(timeout_secs),
        task,
    )
    .await;

    set_active_extract_abort(track_key, None);

    match outcome {
        Err(_) => {
            abort_handle.abort();
            let _ = std::fs::remove_file(target_path);
            emit_extract_progress(app, track_key, 0.0, "error");
            Err(format!(
                "Время извлечения дорожки через FFmpeg истекло (таймаут {} сек). Процесс остановлен.",
                timeout_secs
            ))
        }
        Ok(Err(_join_err)) => {
            let _ = std::fs::remove_file(target_path);
            emit_extract_progress(app, track_key, 0.0, "cancelled");
            Err("Извлечение дорожки отменено пользователем.".to_string())
        }
        Ok(Ok(res)) => {
            if cancel_flag.load(Ordering::SeqCst) {
                let _ = std::fs::remove_file(target_path);
                emit_extract_progress(app, track_key, 0.0, "cancelled");
                return Err("Извлечение дорожки отменено пользователем.".to_string());
            }
            res
        }
    }
}

/// Cancels active track extraction by key.
#[tauri::command]
pub async fn cancel_track_extract(track_key: String) -> Result<bool, String> {
    if let Some(map) = ACTIVE_TRACK_EXTRACTS.get() {
        if let Ok(guard) = map.lock() {
            if let Some(ctrl) = guard.get(&track_key) {
                ctrl.cancelled
                    .store(true, std::sync::atomic::Ordering::SeqCst);
                if let Some(ref handle) = ctrl.abort_handle {
                    handle.abort();
                }
                return Ok(true);
            }
        }
    }
    Ok(false)
}

/// Extracts an audio or subtitle track to a separate file using bundled FFmpeg.
#[tauri::command]
#[allow(clippy::too_many_arguments)]
pub async fn extract_track(
    app: tauri::AppHandle,
    state: State<'_, PlayerState>,
    video_path: String,
    track_type: String,
    track_index: i64,
    ff_index: Option<i64>,
    external_filename: Option<String>,
    target_path: String,
    track_key: Option<String>,
    duration_sec: Option<f64>,
) -> Result<String, String> {
    // When extracting an .aac audio track, automatically mux into .m4a container
    let effective_target_path = if track_type == "audio"
        && target_path.to_lowercase().ends_with(".aac")
    {
        format!(
            "{}.m4a",
            &target_path[..target_path.len() - 4]
        )
    } else {
        target_path
    };

    let cancel_flag =
        std::sync::Arc::new(std::sync::atomic::AtomicBool::new(false));

    // Register task in global cancel registry
    if let Some(ref key) = track_key {
        let map = ACTIVE_TRACK_EXTRACTS.get_or_init(|| {
            std::sync::Mutex::new(std::collections::HashMap::new())
        });
        if let Ok(mut guard) = map.lock() {
            guard.insert(
                key.clone(),
                ActiveExtractControl {
                    cancelled: cancel_flag.clone(),
                    abort_handle: None,
                },
            );
        }
    }
    let _guard = ExtractGuard {
        key: track_key.clone(),
    };

    emit_extract_progress(&app, track_key.as_ref(), 0.0, "running");

    // Determine total duration for accurate progress percentage calculation
    let resolved_duration = match duration_sec {
        Some(d) if d.is_finite() && d > 0.1 => Some(d),
        _ => state
            .mpv
            .get_property_double("duration")
            .ok()
            .filter(|d| d.is_finite() && *d > 0.1),
    };

    // Resolve bundled ffmpeg executable path
    let ffmpeg_path = match resolve_ffmpeg_path() {
        Ok(p) => p,
        Err(e) => {
            emit_extract_progress(&app, track_key.as_ref(), 0.0, "error");
            return Err(e);
        }
    };

    // Create parent directory if missing
    if let Some(parent) =
        std::path::Path::new(&effective_target_path)
            .parent()
    {
        let _ = std::fs::create_dir_all(parent);
    }

    // 1. Check external file: if track already comes from an external file
    if let Some(ref ext_path) = external_filename {
        if !ext_path.is_empty() {
            let resolved = resolve_external_subtitle_path(ext_path, &video_path)
                .unwrap_or_else(|| std::path::PathBuf::from(ext_path));
            if resolved.exists() {
                let resolved_str = resolved.to_string_lossy().to_string();
                // If source file is aac and target container is m4a — remux via FFmpeg
                if resolved_str
                    .to_lowercase()
                    .ends_with(".aac")
                    && effective_target_path
                        .to_lowercase()
                        .ends_with(".m4a")
                {
                    let args = vec![
                        "-y".to_string(),
                        "-i".to_string(),
                        resolved_str.clone(),
                        "-c".to_string(),
                        "copy".to_string(),
                        effective_target_path.clone(),
                    ];
                    if let Ok((true, _)) = run_ffmpeg_with_progress(
                        &ffmpeg_path,
                        &args,
                        60,
                        &app,
                        track_key.as_ref(),
                        resolved_duration,
                        &cancel_flag,
                        &effective_target_path,
                    )
                    .await
                    {
                        emit_extract_progress(&app, track_key.as_ref(), 100.0, "completed");
                        return Ok(effective_target_path);
                    }
                    if cancel_flag.load(std::sync::atomic::Ordering::SeqCst) {
                        return Err("Извлечение дорожки отменено пользователем.".to_string());
                    }
                }

                if let Err(e) = std::fs::copy(&resolved, &effective_target_path) {
                    emit_extract_progress(&app, track_key.as_ref(), 0.0, "error");
                    return Err(format!(
                        "Ошибка копирования внешнего файла: {}",
                        e
                    ));
                }
                emit_extract_progress(&app, track_key.as_ref(), 100.0, "completed");
                return Ok(effective_target_path);
            } else {
                emit_extract_progress(&app, track_key.as_ref(), 0.0, "error");
                return Err(format!(
                    "Файл внешней дорожки не найден: {}",
                    ext_path
                ));
            }
        }
    }

    // 2. Check local video file (unless it is an http/https network stream)
    let is_remote = video_path.starts_with("http://")
        || video_path.starts_with("https://");
    if !is_remote {
        let vpath = std::path::Path::new(&video_path);
        if !vpath.exists() {
            emit_extract_progress(&app, track_key.as_ref(), 0.0, "error");
            return Err(format!(
                "Исходный видеофайл не найден: {}",
                video_path
            ));
        }
    }

    // FFmpeg stream specifier: use exact ff_index (if available), otherwise type:index
    let stream_specifier = if let Some(ffi) = ff_index {
        if ffi > 0 || (ffi == 0 && track_type != "sub") {
            format!("0:{}", ffi)
        } else if track_type == "audio" {
            format!("0:a:{}", track_index.max(0))
        } else {
            format!("0:s:{}", track_index.max(0))
        }
    } else if track_type == "audio" {
        format!("0:a:{}", track_index.max(0))
    } else {
        format!("0:s:{}", track_index.max(0))
    };

    // Attempt 1: Direct stream copy (-c copy)
    let copy_args = vec![
        "-y".to_string(),
        "-i".to_string(),
        video_path.clone(),
        "-map".to_string(),
        stream_specifier.clone(),
        "-c".to_string(),
        "copy".to_string(),
        effective_target_path.clone(),
    ];

    let (mut success, mut err_log) = run_ffmpeg_with_progress(
        &ffmpeg_path,
        &copy_args,
        120,
        &app,
        track_key.as_ref(),
        resolved_duration,
        &cancel_flag,
        &effective_target_path,
    )
    .await?;

    // Attempt 2 (Fallback): If direct stream copy failed,
    // try extracting with automatic FFmpeg conversion
    if !success {
        let retry_args = vec![
            "-y".to_string(),
            "-i".to_string(),
            video_path.clone(),
            "-map".to_string(),
            stream_specifier,
            "-threads".to_string(),
            "0".to_string(),
            effective_target_path.clone(),
        ];
        match run_ffmpeg_with_progress(
            &ffmpeg_path,
            &retry_args,
            180,
            &app,
            track_key.as_ref(),
            resolved_duration,
            &cancel_flag,
            &effective_target_path,
        )
        .await
        {
            Ok((retry_success, retry_err)) => {
                success = retry_success;
                if !retry_err.is_empty() {
                    err_log = retry_err;
                }
            }
            Err(e) => return Err(e),
        }
    }

    if !success {
        emit_extract_progress(&app, track_key.as_ref(), 0.0, "error");
        let last_err = err_log
            .lines()
            .rev()
            .find(|l| {
                l.contains("Error")
                    || l.contains("error")
                    || l.contains("Invalid")
                    || l.contains("Could not")
            })
            .unwrap_or(
                "Неизвестная ошибка извлечения потока \
                 через FFmpeg",
            );
        return Err(format!("Ошибка FFmpeg: {}", last_err));
    }

    emit_extract_progress(&app, track_key.as_ref(), 100.0, "completed");
    Ok(effective_target_path)
}

// ─── Internal Track Detection Algorithms ──────────────────

/// Season and episode identifier for matching videos with external tracks.
#[derive(Debug, PartialEq, Eq, Clone, Copy)]
struct EpisodeKey {
    season: Option<u32>,
    episode: u32,
}

/// Extracts season and episode identifier from a filename.
/// Supports patterns: sXXeYY, sXX.eYY, XXxYY, epXX, eXX, and isolated episode numbers.
fn extract_episode_key(
    name: &str,
) -> Option<EpisodeKey> {
    let s = name.to_lowercase();
    let bytes = s.as_bytes();
    let len = bytes.len();

    // 1. Pattern sXXeYY / sXX.eYY / sXX_eYY
    let mut i = 0;
    while i < len {
        if bytes[i] == b's' {
            let mut j = i + 1;
            while j < len && bytes[j].is_ascii_digit() {
                j += 1;
            }
            let season_digits = &s[(i + 1)..j];
            if !season_digits.is_empty()
                && season_digits.len() <= 3
            {
                let mut k = j;
                if k < len
                    && matches!(
                        bytes[k],
                        b'.' | b'_' | b'-' | b' '
                    )
                {
                    k += 1;
                }
                if k < len && bytes[k] == b'e' {
                    let mut m = k + 1;
                    while m < len
                        && bytes[m].is_ascii_digit()
                    {
                        m += 1;
                    }
                    let ep_digits = &s[(k + 1)..m];
                    if !ep_digits.is_empty()
                        && ep_digits.len() <= 4
                    {
                        let boundary_ok = m == len
                            || !bytes[m]
                                .is_ascii_alphabetic();
                        if boundary_ok {
                            if let (
                                Ok(season),
                                Ok(episode),
                            ) = (
                                season_digits
                                    .parse::<u32>(),
                                ep_digits.parse::<u32>(),
                            ) {
                                return Some(EpisodeKey {
                                    season: Some(season),
                                    episode,
                                });
                            }
                        }
                    }
                }
            }
        }
        i += 1;
    }

    // 2. Pattern XXxYY (e.g., 01x05)
    i = 0;
    while i < len {
        if bytes[i] == b'x' && i > 0 {
            let mut j = i;
            while j > 0 && bytes[j - 1].is_ascii_digit()
            {
                j -= 1;
            }
            let season_digits = &s[j..i];
            if !season_digits.is_empty()
                && season_digits.len() <= 2
            {
                let mut k = i + 1;
                while k < len
                    && bytes[k].is_ascii_digit()
                {
                    k += 1;
                }
                let ep_digits = &s[(i + 1)..k];
                if !ep_digits.is_empty()
                    && ep_digits.len() <= 4
                {
                    let boundary_left = j == 0
                        || !bytes[j - 1]
                            .is_ascii_alphabetic();
                    let boundary_right = k == len
                        || !bytes[k].is_ascii_alphabetic();
                    if boundary_left && boundary_right {
                        if let (Ok(season), Ok(episode)) = (
                            season_digits.parse::<u32>(),
                            ep_digits.parse::<u32>(),
                        ) {
                            return Some(EpisodeKey {
                                season: Some(season),
                                episode,
                            });
                        }
                    }
                }
            }
        }
        i += 1;
    }

    // 3. Pattern epXX or eXX (e.g., ep05 or e05)
    i = 0;
    while i < len {
        let is_e = bytes[i] == b'e';
        let is_ep = bytes[i] == b'e'
            && i + 1 < len
            && bytes[i + 1] == b'p';
        if is_e || is_ep {
            let boundary_left = i == 0
                || !bytes[i - 1].is_ascii_alphanumeric();
            if boundary_left {
                let offset = if is_ep { 2 } else { 1 };
                let mut j = i + offset;
                while j < len
                    && bytes[j].is_ascii_digit()
                {
                    j += 1;
                }
                let ep_digits = &s[(i + offset)..j];
                if !ep_digits.is_empty()
                    && ep_digits.len() <= 4
                {
                    let boundary_right = j == len
                        || !bytes[j].is_ascii_alphabetic();
                    if boundary_right {
                        if let Ok(episode) =
                            ep_digits.parse::<u32>()
                        {
                            return Some(EpisodeKey {
                                season: None,
                                episode,
                            });
                        }
                    }
                }
            }
        }
        i += 1;
    }

    // 4. Pattern of isolated episode number in brackets [05] or spaces " - 05 "
    i = 0;
    while i < len {
        if (bytes[i] == b'['
            || (i > 0
                && bytes[i - 1] == b'-'
                && bytes[i] == b' '))
            && i + 1 < len
        {
            let start = i + 1;
            let mut j = start;
            while j < len && bytes[j].is_ascii_digit() {
                j += 1;
            }
            let digits = &s[start..j];
            if !digits.is_empty() && digits.len() <= 4 {
                let is_bracket = bytes[i] == b'['
                    && j < len
                    && bytes[j] == b']';
                let is_dash = bytes[i] == b' '
                    && j < len
                    && (bytes[j] == b' '
                        || bytes[j] == b'['
                        || bytes[j] == b'.');
                if is_bracket || is_dash {
                    if let Ok(episode) =
                        digits.parse::<u32>()
                    {
                        return Some(EpisodeKey {
                            season: None,
                            episode,
                        });
                    }
                }
            }
        }
        i += 1;
    }

    None
}

/// Matches a track name against the current video file.
/// Ensures strict episode binding: tracks from other episodes are rejected.
fn is_track_matching_video(
    video_stem: &str,
    track_stem: &str,
) -> bool {
    let v_lower = video_stem.to_lowercase();
    let t_lower = track_stem.to_lowercase();

    // Quick check: exact match or track starts with video name
    if t_lower == v_lower
        || t_lower.starts_with(&v_lower)
    {
        return true;
    }

    // Reverse check: video name starts with track name (if video has quality/rip tags appended)
    if v_lower.starts_with(&t_lower)
        && t_lower.len() >= 4
    {
        return true;
    }

    let v_ep = extract_episode_key(&v_lower);
    let t_ep = extract_episode_key(&t_lower);

    match (v_ep, t_ep) {
        (Some(ve), Some(te)) => {
            if let (Some(vs), Some(ts)) =
                (ve.season, te.season)
            {
                vs == ts && ve.episode == te.episode
            } else {
                ve.episode == te.episode
            }
        }
        (Some(_), None) => {
            t_lower.contains(&v_lower)
                || (v_lower.contains(&t_lower)
                    && t_lower.len() >= 4)
        }
        (None, Some(_)) => false,
        (None, None) => {
            t_lower.contains(&v_lower)
                || (v_lower.contains(&t_lower)
                    && t_lower.len() >= 4)
        }
    }
}

// ─── External Track Scan Cache ──────────────────────────

/// Scan result for a specific video, checking mtime of parent and direct subdirectories.
///
/// Lists are already filtered by video name; a sibling episode cannot reuse
/// this cache. Dependency checks run without holding the cache mutex.
#[derive(Clone)]
struct ExternalScanCache {
    video_path: PathBuf,
    dir: PathBuf,
    subdir_mtimes: Vec<(PathBuf, Option<SystemTime>)>,
    mtime: Option<SystemTime>,
    audio: Vec<PathBuf>,
    subtitles: Vec<PathBuf>,
}

static EXTERNAL_SCAN_CACHE: OnceLock<
    Mutex<Option<ExternalScanCache>>,
> = OnceLock::new();

/// Global serialization of the external track addition phase.
///
/// Background `open_file` task and `load_external_tracks_for_file` from
/// frontend can run in parallel for the same file. Without a mutex, both
/// sides would see an empty `track-list` and add duplicates.
/// Directory scanning does not hold the mutex (read-only).
static EXTERNAL_LOAD_LOCK: OnceLock<Mutex<()>> =
    OnceLock::new();

/// Forces reset of the external track scan cache (e.g., when enabling auto-load on the fly).
pub fn invalidate_external_scan_cache() {
    if let Some(lock) = EXTERNAL_SCAN_CACHE.get() {
        if let Ok(mut slot) = lock.lock() {
            *slot = None;
        }
    }
}

/// Only the loaded target may receive tracks, including post-load aid/sid restoration.
fn task_still_current(
    mpv: &MpvManager,
    video_path: &Path,
    _prev_path: &str,
    generation: Option<u64>,
) -> bool {
    if generation.is_some_and(|g| current_open_generation() != g) { return false; }
    let current = mpv.get_property_string("path").unwrap_or_default();
    !current.is_empty() && super::background_io::same_path(&current, &video_path.to_string_lossy())
}

/// External track scan with parent-directory mtime cache.
///
/// Cache miss — full scan; hit — clone of two vectors without a single
/// disk access other than one `metadata()` call to check mtime.
fn cached_scan_external_tracks(
    video_path: &Path,
    keep_reading: &mut impl FnMut() -> bool,
) -> Option<(Vec<PathBuf>, Vec<PathBuf>)> {
    let parent = match video_path.parent() {
        Some(p) => p.to_path_buf(),
        None => return Some((Vec::new(), Vec::new())),
    };
    let mtime = dir_mtime(&parent);
    let cache_lock = EXTERNAL_SCAN_CACHE
        .get_or_init(|| Mutex::new(None));
    let cached = cache_lock.lock().ok().and_then(|slot| slot.as_ref()
        .filter(|cache| cache.video_path == video_path && cache.dir == parent && cache.mtime == mtime)
        .cloned());
    if let Some(cache) = cached {
        let mut fresh = true;
        for (subdir, modified) in &cache.subdir_mtimes {
            if !keep_reading() { return None; }
            if dir_mtime(subdir) != *modified { fresh = false; break; }
        }
        if fresh { return Some((cache.audio, cache.subtitles)); }
    }
    let (audio, subtitles, subdir_mtimes) = scan_external_tracks(video_path, keep_reading)?;
    if let Ok(mut slot) = cache_lock.lock() {
        *slot = Some(ExternalScanCache {
            video_path: video_path.to_path_buf(),
            subdir_mtimes,
            dir: parent,
            mtime,
            audio: audio.clone(),
            subtitles: subtitles.clone(),
        });
    }
    Some((audio, subtitles))
}

type ExternalTrackScan = (Vec<PathBuf>, Vec<PathBuf>, Vec<(PathBuf, Option<SystemTime>)>);

fn scan_external_tracks(
    video_path: &std::path::Path,
    keep_reading: &mut impl FnMut() -> bool,
) -> Option<ExternalTrackScan> {
    let mut audio_files = Vec::new();
    let mut subtitle_files = Vec::new();
    let mut subdir_mtimes = Vec::new();

    let parent = match video_path.parent() {
        Some(p) => p,
        None => return Some((audio_files, subtitle_files, subdir_mtimes)),
    };

    // Lowercase video filename: same directory => matching
    // names uniquely identify the file without canonicalize on write.
    let video_file_lower = video_path
        .file_name()
        .map(|n| n.to_string_lossy().to_lowercase())
        .unwrap_or_default();
    let video_stem = match video_path
        .file_stem()
        .and_then(|s| s.to_str())
    {
        Some(s) => s,
        None => return Some((audio_files, subtitle_files, subdir_mtimes)),
    };

    // Single pass over directory instead of per-file stat syscalls.
    let listing = list_folder_while(parent, keep_reading)?;
    let mut direct_subdirs = Vec::new();

    // 1. Level 0: directory alongside the video file
    for entry in listing.entries.iter().filter(|e| e.is_file) {
        if !video_file_lower.is_empty()
            && entry.file_name_lower == video_file_lower
        {
            continue;
        }

        if let Some(ext) = entry.extension_lower.as_deref() {
            let track_stem = Path::new(&entry.file_name)
                .file_stem()
                .and_then(|s| s.to_str())
                .unwrap_or("");
            if is_track_matching_video(
                video_stem, track_stem,
            ) {
                if is_audio_extension(ext) {
                    audio_files.push(entry.path.clone());
                } else if is_subtitle_extension(ext) {
                    subtitle_files.push(entry.path.clone());
                }
            }
        }
    }
    for entry in listing.entries.iter().filter(|e| e.is_dir) {
        direct_subdirs.push(entry.path.clone());
    }

    // 2. Level 1: direct subdirectories (e.g., Subs, Audio, Subtitles, etc.), no deeper recursion
    for subdir in direct_subdirs {
        if !keep_reading() { return None; }
        subdir_mtimes.push((subdir.clone(), dir_mtime(&subdir)));
        for entry in list_folder_while(&subdir, keep_reading)?
            .entries
            .iter()
            .filter(|e| e.is_file)
        {
            if let Some(ext) = entry.extension_lower.as_deref()
            {
                let track_stem = Path::new(&entry.file_name)
                    .file_stem()
                    .and_then(|s| s.to_str())
                    .unwrap_or("");
                if is_track_matching_video(
                    video_stem, track_stem,
                ) {
                    if is_audio_extension(ext) {
                        audio_files.push(entry.path.clone());
                    } else if is_subtitle_extension(ext) {
                        subtitle_files.push(entry.path.clone());
                    }
                }
            }
        }
    }

    // Sort using natural order (Natural Sort)
    audio_files.sort_by(|a, b| {
        let na = a
            .file_name()
            .unwrap_or_default()
            .to_string_lossy();
        let nb = b
            .file_name()
            .unwrap_or_default()
            .to_string_lossy();
        natural_cmp(&na, &nb)
    });
    subtitle_files.sort_by(|a, b| {
        let na = a
            .file_name()
            .unwrap_or_default()
            .to_string_lossy();
        let nb = b
            .file_name()
            .unwrap_or_default()
            .to_string_lossy();
        natural_cmp(&na, &nb)
    });

    Some((audio_files, subtitle_files, subdir_mtimes))
}

/// Internal auto-load helper for external audio and subtitle tracks.
///
/// Accepts a ready `&MpvManager` (rather than full `PlayerState`) so it can be called
/// from the background file-open thread. Flags are read once by the caller;
/// directory scan comes from the mtime cache (`cached_scan_external_tracks`).
/// `generation` + `prev_path` guard against mixing tracks into the wrong file
/// (see `task_still_current`); addition phase is serialized by a global
/// mutex against duplicates on parallel calls.
pub fn load_external_tracks_internal(
    mpv: &Arc<MpvManager>,
    video_path: &std::path::Path,
    auto_select_audio: bool,
    generation: Option<u64>,
    prev_path: &str,
) -> Result<(), String> {
    if !task_still_current(mpv, video_path, prev_path, generation) {
        return Ok(());
    }
    let target = video_path.to_string_lossy();
    let mut scan_gate = generation.map(|g| super::background_io::ScanGate::new(mpv, &target, "", g));
    let mut keep_reading = || scan_gate.as_mut().is_none_or(|gate| gate.keep_reading());
    let Some((audio_files, subtitle_files)) =
        cached_scan_external_tracks(video_path, &mut keep_reading) else { return Ok(()); };

    if audio_files.is_empty()
        && subtitle_files.is_empty()
    {
        return Ok(());
    }

    let _guard = EXTERNAL_LOAD_LOCK
        .get_or_init(|| Mutex::new(()))
        .lock()
        .ok();
    // Re-check under mutex: while waiting in queue,
    // the file may have already been switched.
    if !task_still_current(mpv, video_path, prev_path, generation) {
        return Ok(());
    }

    // Remember currently active audio and subtitle tracks before adding external files
    let original_aid = mpv
        .get_property_string("aid")
        .unwrap_or_default();
    let original_sid = mpv
        .get_property_string("sid")
        .unwrap_or_default();

    // Collect already loaded external files to prevent duplicate loading
    let track_count = mpv
        .get_property_double("track-list/count")
        .unwrap_or(0.0) as i64;
    let mut existing_external_files = HashSet::new();
    for i in 0..track_count {
        if let Ok(ext_fn) =
            mpv.get_property_string(&format!(
                "track-list/{}/external-filename",
                i
            ))
        {
            if !ext_fn.is_empty() {
                let norm = ext_fn
                    .replace('\\', "/")
                    .to_lowercase();
                existing_external_files.insert(norm);
            }
        }
    }

    let mut newly_added_audio = false;

    // Load discovered external audio tracks
    for audio_path in audio_files {
        if !keep_reading() { return Ok(()); }
        let _transition = super::dir_scan::lock_open_transition()?;
        if !task_still_current(mpv, video_path, prev_path, generation) { return Ok(()); }
        let path_str = audio_path.to_string_lossy();
        let safe_path = escape_mpv_path(&path_str);
        let norm_path = safe_path.to_lowercase();

        if !existing_external_files.contains(&norm_path) {
            let cmd = format!(
                "audio-add \"{}\" auto",
                safe_path
            );
            if let Err(e) = mpv.command(&cmd) {
                eprintln!(
                    "Не удалось подключить внешнюю \
                    аудиодорожку {}: {}",
                    path_str, e
                );
                crate::logging::log_warn(
                    "tracks",
                    &format!("Failed to load external audio track {path_str}: {e}"),
                );
            } else {
                existing_external_files
                    .insert(norm_path);
                newly_added_audio = true;
            }
        }
    }

    // When an external audio track is loaded:
    // If auto-select is OFF (default), forcibly restore the original video's audio track.
    // If auto-select is ON, switch to the last external track.
    if newly_added_audio {
        let _transition = super::dir_scan::lock_open_transition()?;
        if !task_still_current(mpv, video_path, "", generation) { return Ok(()); }
        if !auto_select_audio {
            if !original_aid.is_empty() {
                if let Err(err) = mpv.set_aid_string_synced(&original_aid) {
                    crate::logging::log_warn(
                        "tracks",
                        &format!("Failed to restore original audio track '{original_aid}': {err}"),
                    );
                }
            }
        } else {
            // Switch to the loaded audio track (last added ID in track-list)
            let updated_count = mpv
                .get_property_double("track-list/count")
                .unwrap_or(0.0) as i64;
            for i in (0..updated_count).rev() {
                let t_type = mpv
                    .get_property_string(&format!(
                        "track-list/{}/type",
                        i
                    ))
                    .unwrap_or_default();
                if t_type == "audio" {
                    if let Ok(id) = mpv
                        .get_property_double(&format!(
                            "track-list/{}/id",
                            i
                        ))
                    {
                        if let Err(err) = mpv.set_audio_track_synced(id as i64) {
                            crate::logging::log_warn(
                                "tracks",
                                &format!("Failed to auto-select external audio track id={}: {err}", id as i64),
                            );
                        }
                        break;
                    }
                }
            }
        }
    }

    let mut newly_added_sub = false;

    // Load discovered external subtitles with "auto" flag (without forcing activation)
    for sub_path in subtitle_files {
        if !keep_reading() { return Ok(()); }
        let _transition = super::dir_scan::lock_open_transition()?;
        if !task_still_current(mpv, video_path, prev_path, generation) { return Ok(()); }
        let path_str = sub_path.to_string_lossy();
        let safe_path = escape_mpv_path(&path_str);
        let norm_path = safe_path.to_lowercase();

        if !existing_external_files.contains(&norm_path) {
            let cmd = format!(
                "sub-add \"{}\" auto",
                safe_path
            );
            if let Err(e) = mpv.command(&cmd) {
                eprintln!(
                    "Не удалось подключить внешние \
                    субтитры {}: {}",
                    path_str, e
                );
                crate::logging::log_warn(
                    "tracks",
                    &format!("Failed to load external subtitle track {path_str}: {e}"),
                );
            } else {
                existing_external_files
                    .insert(norm_path);
                newly_added_sub = true;
            }
        }
    }

    // Ensure loading external subtitles does not alter or force-enable subtitles:
    // preserve the original subtitle selection state (including "no").
    if newly_added_sub && !original_sid.is_empty() {
        let _transition = super::dir_scan::lock_open_transition()?;
        if !task_still_current(mpv, video_path, "", generation) { return Ok(()); }
        let current_sid = mpv
            .get_property_string("sid")
            .unwrap_or_default();
        if current_sid != original_sid {
            let _ = mpv.set_property_string(
                "sid",
                &original_sid,
            );
        }
    }

    Ok(())
}

// ─── Interactive Subtitle Search (Searchable Subtitles) ───
/// Chooses the optimal sequence of `(output_codec, muxer_format, parse_as_ass)` pairs
/// for extracting an embedded subtitle track via FFmpeg based on its codec.
fn subtitle_extraction_strategies(
    codec: &str,
    is_mkv_family: bool,
) -> Vec<(&'static str, &'static str, bool)> {
    let c = codec.to_ascii_lowercase();
    if c.contains("ass") || c.contains("ssa") {
        // Native ASS/SSA: fast copy with styles first, then rebuild.
        return vec![("copy", "ass", true), ("ass", "ass", true), ("srt", "srt", false)];
    }
    if c.contains("srt") || c.contains("subrip") {
        // Native SRT: copy first, then rebuild.
        return vec![("copy", "srt", false), ("srt", "srt", false), ("ass", "ass", true)];
    }
    if c.contains("webvtt") || c.contains("vtt") {
        // WebVTT (WebM / HLS / MP4): copy preserves <v Speaker> and tags, then SRT/ASS.
        return vec![("copy", "webvtt", false), ("srt", "srt", false), ("ass", "ass", true)];
    }
    if c.contains("mov_text")
        || c.contains("tx3g")
        || c.contains("ttml")
        || c.contains("sami")
        || c.contains("realtext")
        || c.contains("jacosub")
        || c.contains("subviewer")
    {
        // Container and rich text codecs (MP4/MOV/3GP, etc.): -c:s copy is incompatible
        // with ASS/SRT muxers, so transcode directly (ASS first to preserve tags).
        return vec![("ass", "ass", true), ("srt", "srt", false)];
    }
    if !c.is_empty() {
        // Other text/broadcast codecs (eia_608, dvb_teletext, microdvd, mpl2, text, arib, etc.):
        // direct conversion to SRT, then fallback to ASS.
        return vec![("srt", "srt", false), ("ass", "ass", true)];
    }
    if is_mkv_family {
        vec![("copy", "ass", true), ("copy", "srt", false), ("ass", "ass", true), ("srt", "srt", false)]
    } else {
        vec![("srt", "srt", false), ("ass", "ass", true), ("copy", "srt", false)]
    }
}

/// Launches bundled FFmpeg to extract or transcode subtitles to stdout.
async fn run_ffmpeg_subtitle_extract<F>(
    ffmpeg_path: &Path,
    input_path: &str,
    map_spec: Option<&str>,
    codec_opt: &str,
    fmt_opt: &str,
    parse_as_ass: bool,
    cancelled: &F,
    analysis_guard: std::sync::Arc<tokio::sync::OwnedMutexGuard<()>>,
) -> Result<Vec<SubtitleLineInfo>, String>
where
    F: Fn() -> bool,
{
    let mut cmd = tokio::process::Command::new(ffmpeg_path);
    cmd.args(["-y", "-loglevel", "error", "-i", input_path]);
    if let Some(spec) = map_spec {
        cmd.args(["-map", spec]);
    }
    cmd.args(["-vn", "-an", "-dn", "-c:s", codec_opt, "-f", fmt_opt, "-"]);
    cmd.kill_on_drop(true);
    #[cfg(target_os = "windows")]
    {
        const CREATE_NO_WINDOW: u32 = 0x08000000;
        cmd.creation_flags(CREATE_NO_WINDOW);
    }

    let output = subtitle_io::output(
        &mut cmd,
        MAX_SUBTITLE_STDOUT_BYTES,
        std::time::Duration::from_secs(45),
        cancelled,
        analysis_guard,
    )
    .await?;

    if output.status.success() && !output.stdout.is_empty() {
        if output.stdout.len() > MAX_SUBTITLE_STDOUT_BYTES {
            eprintln!(
                "[L-MPV] Поток субтитров превышает лимит {} байт для формата {}",
                MAX_SUBTITLE_STDOUT_BYTES, fmt_opt
            );
            crate::logging::log_warn(
                "tracks",
                &format!(
                    "Subtitle stream exceeds {MAX_SUBTITLE_STDOUT_BYTES} bytes limit for format {fmt_opt}, track skipped"
                ),
            );
            return Ok(Vec::new());
        }
        let text = decode_subtitle_bytes(&output.stdout);
        let parsed = if parse_as_ass {
            parse_ass(&text)
        } else {
            parse_srt_or_vtt(&text)
        };
        return Ok(parsed);
    }

    if !output.status.success() {
        let err_msg = String::from_utf8_lossy(&output.stderr);
        if !err_msg.trim().is_empty() {
            eprintln!(
                "[L-MPV] FFmpeg вернул ошибку при извлечении субтитров ({} -c:s {}, map {:?}): {}",
                fmt_opt, codec_opt, map_spec, err_msg.trim()
            );
            crate::logging::log_warn(
                "tracks",
                &format!(
                    "FFmpeg returned an error while extracting subtitles ({fmt_opt} -c:s {codec_opt}): {}",
                    err_msg.trim()
                ),
            );
        } else {
            crate::logging::log_warn_throttled(
                "tracks",
                &format!(
                    "FFmpeg subtitle extract exited {:?} with empty stderr ({fmt_opt} -c:s {codec_opt})",
                    output.status.code(),
                ),
                300,
            );
        }
    }
    Ok(Vec::new())
}

// Parsing, decoding, and cleanup live in `super::subtitles`
// so the exact same logic serves both FFmpeg extraction
// and reading `sub-lines` from mpv memory without copy drift.

/// Full analysis and extraction of all subtitle cues for the given track via bundled FFmpeg.
///
/// Finds the target track by `track_id` (or uses the active one),
/// and if the track is embedded in a video file (MKV, MP4, etc.), spawns an optimized
/// FFmpeg process converting to SRT directly to stdout without disk writes.
/// For external tracks, parses the file directly from disk instantaneously.
#[tauri::command]
pub async fn analyze_subtitle_track(
    state: State<'_, PlayerState>,
    track_id: Option<i64>,
) -> Result<Vec<SubtitleLineInfo>, String> {
    let generation = SUBTITLE_ANALYSIS_GENERATION.fetch_add(1, std::sync::atomic::Ordering::SeqCst) + 1;
    // Only one resource budget is live at a time. A replacement request cancels
    // FFmpeg cooperatively; superseded queued requests never start extraction.
    let _analysis = std::sync::Arc::new(SUBTITLE_ANALYSIS_LOCK
        .get_or_init(|| std::sync::Arc::new(tokio::sync::Mutex::new(())))
        .clone().lock_owned().await);
    if SUBTITLE_ANALYSIS_GENERATION.load(std::sync::atomic::Ordering::SeqCst) != generation {
        return Err("Subtitle extraction cancelled".into());
    }
    // 1. Get media file path
    let video_path_str = state.mpv.get_property_string("path").unwrap_or_default();

    let cancelled = || SUBTITLE_ANALYSIS_GENERATION.load(std::sync::atomic::Ordering::SeqCst) != generation
        || !super::background_io::same_path(&state.mpv.get_property_string("path").unwrap_or_default(), &video_path_str);
    // 2. Get list of all tracks
    let all_tracks = get_tracks(state.clone())?;
    let sub_tracks: Vec<TrackInfo> = all_tracks.into_iter().filter(|t| t.track_type == "sub").collect();
    if sub_tracks.is_empty() {
        return Ok(Vec::new());
    }

    // 3. Determine target track
    let target_track = if let Some(tid) = track_id {
        sub_tracks.iter().find(|t| t.id == tid).cloned()
    } else {
        sub_tracks.iter().find(|t| t.selected).cloned().or_else(|| sub_tracks.first().cloned())
    };

    let target = match target_track {
        Some(t) => t,
        None => return Ok(Vec::new()),
    };

    // Disk cache of parsed subtitles (LRU up to 20 files)
    let cache_dir_opt = get_data_dir().ok().map(|d| d.join("cache").join("subtitles"));
    let target_file_path = if target.external && !target.external_filename.is_empty() {
        resolve_external_subtitle_path(&target.external_filename, &video_path_str)
            .unwrap_or_else(|| std::path::PathBuf::from(&target.external_filename))
    } else {
        std::path::PathBuf::from(&video_path_str)
    };

    let cache_key_opt = if target_file_path.is_file() {
        if let Ok(meta) = std::fs::metadata(&target_file_path) {
            let size = meta.len();
            let mtime = meta
                .modified()
                .ok()
                .and_then(|t| t.duration_since(std::time::UNIX_EPOCH).ok())
                .map(|d| d.as_secs())
                .unwrap_or(0);
            Some(generate_subtitles_cache_key(
                &target_file_path.to_string_lossy(),
                size,
                mtime,
                target.id,
            ))
        } else {
            None
        }
    } else {
        None
    };

    if let (Some(ref cache_dir), Some(ref key)) = (&cache_dir_opt, &cache_key_opt) {
        if let Some(cached_lines) = read_subtitles_cache(cache_dir, key) {
            // Guard against corrupted cache: if file is longer than 2 minutes, but cache has <= 10 cues,
            // treat cache as an incomplete playhead fragment and re-scan.
            let duration = state.mpv.get_property_double("duration").unwrap_or(0.0);
            if duration <= 120.0 || cached_lines.len() > 10 {
                return Ok(cached_lines);
            }
        }
    }

    // 4. If track is external — read file directly from disk.
    // Path from mpv may be relative: look alongside the video file.
    // Decode with encoding detection (UTF-8/UTF-16/windows-1251).
    if target.external {
        if target.external_filename.is_empty() {
            return Err("Файл внешних субтитров не указан".to_string());
        }
        let ext_path_opt = resolve_external_subtitle_path(
            &target.external_filename,
            &video_path_str,
        );
        // External track file disappeared from disk: cannot continue —
        // FFmpeg by index would pull cues from an unrelated embedded track.
        if ext_path_opt.is_none() {
            return Err(format!(
                "Файл внешних субтитров не найден: {}",
                target.external_filename
            ));
        }
        if let Some(ext_path) = ext_path_opt {
            let bytes = subtitle_io::read_file(&ext_path, MAX_SUBTITLE_STDOUT_BYTES).await?;
            if cancelled() { return Err("Subtitle extraction cancelled".into()); }
            let ext = ext_path
                .extension()
                .and_then(|e| e.to_str())
                .unwrap_or("")
                .to_lowercase();
            if is_bitmap_subtitle(&target.codec, &ext) {
                return Err(
                    "Графические субтитры (PGS/VobSub/SUP): \
                     в них нет текстового слоя, распознавание \
                     (OCR) не поддерживается"
                        .to_string(),
                );
            }
            let content = decode_subtitle_bytes(&bytes);
            let mut parsed = if ext == "ass" || ext == "ssa" {
                parse_ass(&content)
            } else {
                parse_srt_or_vtt(&content)
            };
            // If extension is not ASS, but content has ASS/SSA markup — try parsing as ASS.
            if parsed.is_empty()
                && ext != "ass"
                && ext != "ssa"
                && (content.contains("[Script Info]") || content.contains("Dialogue:"))
            {
                parsed = parse_ass(&content);
            }
            // If external file is in a rare text format (.sub MicroDVD, .smi SAMI, .sbv, .stl, .rt, etc.),
            // convert it to standard SRT via bundled FFmpeg.
            if parsed.is_empty() {
                if let Ok(ffmpeg_path) = resolve_ffmpeg_path() {
                    let ext_str = ext_path.to_string_lossy().into_owned();
                    match run_ffmpeg_subtitle_extract(
                        &ffmpeg_path,
                        &ext_str,
                        None,
                        "srt",
                        "srt",
                        false,
                        &cancelled,
                        _analysis.clone(),
                    )
                    .await
                    {
                        Ok(converted) if !converted.is_empty() => parsed = converted,
                        Err(err)
                            if err == "Subtitle extraction cancelled"
                                || err == "Subtitle stream limit exceeded" =>
                        {
                            return Err(err);
                        }
                        Ok(_) => {}
                        Err(err) => {
                            crate::logging::log_warn_throttled(
                                "tracks",
                                &format!("rare subtitle format {ext_str} ffmpeg conversion failed: {err}"),
                                300,
                            );
                        }
                    }
                }
            }
            if !parsed.is_empty() {
                if let (Some(ref cache_dir), Some(ref key)) = (&cache_dir_opt, &cache_key_opt) {
                    write_subtitles_cache(cache_dir, key, &parsed);
                }
            }
            return Ok(parsed);
        }
    }

    // Image-based embedded tracks cannot be converted to text by FFmpeg —
    // skip heavy calls and go straight to the fallback source.
    let embedded_bitmap =
        !target.external && is_bitmap_subtitle(&target.codec, "");

    let vpath = std::path::Path::new(&video_path_str);

    // 5. Primary and ultra-fast source for MKV / WebM / MKA / MK3D:
    // direct lightweight Rust Matroska container parser (similar to Aegisub's algorithm).
    // Scans cluster headers and seeks past video frames,
    // extracting full subtitle text in ~50-150 ms even from 40-80 GB files.
    let lower_path = video_path_str.to_lowercase();
    let is_matroska_file = lower_path.ends_with(".mkv")
        || lower_path.ends_with(".webm")
        || lower_path.ends_with(".mka")
        || lower_path.ends_with(".mk3d");

    if !target.external && !embedded_bitmap && is_matroska_file && vpath.exists() && vpath.is_file() {
        let embedded_subs: Vec<&TrackInfo> =
            sub_tracks.iter().filter(|t| !t.external).collect();
        let embedded_sub_index = embedded_subs
            .iter()
            .position(|t| t.id == target.id)
            .unwrap_or(0);

        // Parsing runs in the blocking thread pool so disk I/O
        // does not occupy async runtime worker threads.
        let mkv_path = vpath.to_path_buf();
        let mkv_title = target.title.clone();
        let mkv_lang = target.lang.clone();
        let analysis = _analysis.clone();
        let mkv_result = tauri::async_runtime::spawn_blocking(move || {
            // A dropped IPC future must not admit another resource budget
            // while this non-abortable blocking parser is still running.
            let _analysis = analysis;
            let query = super::matroska::MatroskaTrackQuery {
                embedded_index: embedded_sub_index,
                title: &mkv_title,
                lang: &mkv_lang,
            };
            super::matroska::extract_matroska_subtitles(&mkv_path, &query)
        })
        .await
        .unwrap_or_else(|e| {
            Err(format!("Задача разбора Matroska аварийно завершилась: {}", e))
        });
        if cancelled() { return Err("Subtitle extraction cancelled".into()); }

        match mkv_result {
            Ok(lines) => {
                if !lines.is_empty() {
                    if let (Some(ref cache_dir), Some(ref key)) = (&cache_dir_opt, &cache_key_opt) {
                        write_subtitles_cache(cache_dir, key, &lines);
                    }
                    return Ok(lines);
                }
            }
            Err(err) => {
                eprintln!(
                    "[L-MPV MatroskaParser] Ошибка прямого извлечения MKV (fallback на FFmpeg): {}",
                    err
                );
                crate::logging::log_warn(
                    "tracks",
                    &format!("Direct MKV extraction failed, falling back to FFmpeg: {err}"),
                );
            }
        }
    }

    // 6. Universal FFmpeg source for all containers (MP4/MOV/M4V/AVI/TS/WMV/OGM/FLV, etc.)
    // or as fallback for non-standard MKV/WebM.
    if !target.external && !embedded_bitmap && vpath.exists() && vpath.is_file() {
        let ffmpeg_path = resolve_ffmpeg_path()?;

        // Index among embedded video file subtitles for the FFmpeg specifier
        let embedded_subs: Vec<&TrackInfo> =
            sub_tracks.iter().filter(|t| !t.external).collect();
        let embedded_sub_index = embedded_subs
            .iter()
            .position(|t| t.id == target.id)
            .unwrap_or(0);

        // Deduplicated list of specifiers:
        // 0:s:{embedded_sub_index} and exact 0:{ff_index} (when ff_index >= 0).
        let primary_spec = format!("0:s:{}", embedded_sub_index);
        let mut stream_specifiers = vec![primary_spec.clone()];
        if target.ff_index >= 0 {
            let exact_spec = format!("0:{}", target.ff_index);
            if exact_spec != primary_spec {
                stream_specifiers.push(exact_spec);
            }
        }

        let strategies = subtitle_extraction_strategies(&target.codec, is_matroska_file);
        for target_spec in &stream_specifiers {
            for &(codec_opt, fmt_opt, parse_as_ass) in &strategies {
                match run_ffmpeg_subtitle_extract(
                    &ffmpeg_path,
                    &video_path_str,
                    Some(target_spec),
                    codec_opt,
                    fmt_opt,
                    parse_as_ass,
                    &cancelled,
                    _analysis.clone(),
                )
                .await
                {
                    Ok(lines) if !lines.is_empty() => {
                        if let (Some(ref cache_dir), Some(ref key)) =
                            (&cache_dir_opt, &cache_key_opt)
                        {
                            write_subtitles_cache(cache_dir, key, &lines);
                        }
                        return Ok(lines);
                    }
                    Ok(_) => {}
                    Err(error)
                        if error == "Subtitle extraction cancelled"
                            || error == "Subtitle stream limit exceeded" =>
                    {
                        return Err(error);
                    }
                    Err(error) => {
                        // Keep trying strategies and specifiers; do not retry when limits are exceeded.
                        eprintln!(
                            "[L-MPV] Subtitle extraction ({fmt_opt} -c:s {codec_opt}, {target_spec}): {error}"
                        );
                        crate::logging::log_warn(
                            "tracks",
                            &format!(
                                "Subtitle extraction ({fmt_opt} -c:s {codec_opt}): {error}"
                            ),
                        );
                    }
                }
            }
        }
    }

    // 7. Fallback source: reading `sub-lines` from mpv memory (for streaming or network URLs).
    // Do not save this fragment to disk cache, since `sub-lines` contains
    // only cues around the current playback position.
    if let Ok(lines) = state.mpv.get_sub_lines("sub-lines") {
        if !lines.is_empty() {
            return Ok(lines);
        }
    }
    if let Ok(lines) = state.mpv.get_sub_lines("secondary-sub-lines") {
        if !lines.is_empty() {
            return Ok(lines);
        }
    }

    if is_bitmap_subtitle(&target.codec, "") {
        return Err(
            "Графические субтитры (PGS/VobSub/SUP): \
             в них нет текстового слоя, распознавание \
             (OCR) не поддерживается"
                .to_string(),
        );
    }

    crate::logging::log_warn(
        "tracks",
        &format!(
            "subtitle analysis yielded no cues (track id={} codec={} external={})",
            target.id, target.codec, target.external
        ),
    );
    Ok(Vec::new())
}

/// Returns parsed subtitle lines for the currently active track.
#[tauri::command]
pub async fn get_active_subtitle_lines(
    state: State<'_, PlayerState>,
) -> Result<Vec<SubtitleLineInfo>, String> {
    analyze_subtitle_track(state, None).await
}

#[cfg(test)]
mod external_cache_tests {
    use super::*;
    #[test]
    fn external_cache_is_scoped_to_video_and_invalidates_on_subfolder_changes() {
        let root = std::env::temp_dir().join(format!("lmpv-track-cache-{}", std::process::id()));
        let subs = root.join("Subs");
        std::fs::create_dir_all(&subs).unwrap();
        for name in ["Show.S01E01.mkv", "Show.S01E02.mkv", "Show.S01E01.aac", "Show.S01E02.aac"] {
            std::fs::write(root.join(name), []).unwrap();
        }
        std::fs::write(subs.join("Show.S01E01.srt"), []).unwrap();
        let first = root.join("Show.S01E01.mkv");
        let second = root.join("Show.S01E02.mkv");
        let (audio1, sub1) = cached_scan_external_tracks(&first, &mut || true).unwrap();
        let (audio2, sub2) = cached_scan_external_tracks(&second, &mut || true).unwrap();
        assert_eq!(audio1, vec![root.join("Show.S01E01.aac")]);
        assert_eq!(audio2, vec![root.join("Show.S01E02.aac")]);
        assert_eq!(sub1, vec![subs.join("Show.S01E01.srt")]);
        assert!(sub2.is_empty());
        cached_scan_external_tracks(&first, &mut || true).unwrap();
        let parent_mtime = dir_mtime(&root);
        std::thread::sleep(std::time::Duration::from_millis(20));
        std::fs::remove_file(subs.join("Show.S01E01.srt")).unwrap();
        std::fs::write(subs.join("Show.S01E01.vtt"), []).unwrap();
        assert_eq!(dir_mtime(&root), parent_mtime);
        let (_, subtitles) = cached_scan_external_tracks(&first, &mut || true).unwrap();
        std::fs::remove_dir_all(root).unwrap();
        assert_eq!(subtitles, vec![subs.join("Show.S01E01.vtt")]);
    }

    #[test]
    fn subtitle_strategies_cover_mp4_webm_ass_and_broadcast_codecs() {
        let mp4 = subtitle_extraction_strategies("mov_text", false);
        assert!(!mp4.iter().any(|&(c, _, _)| c == "copy"));
        assert_eq!(mp4[0], ("ass", "ass", true));
        assert_eq!(mp4[1], ("srt", "srt", false));

        let vtt = subtitle_extraction_strategies("webvtt", false);
        assert_eq!(vtt[0], ("copy", "webvtt", false));
        assert!(vtt.contains(&("srt", "srt", false)));

        let ass = subtitle_extraction_strategies("ass", true);
        assert_eq!(ass[0], ("copy", "ass", true));
        assert!(ass.contains(&("ass", "ass", true)));

        let srt = subtitle_extraction_strategies("subrip", true);
        assert_eq!(srt[0], ("copy", "srt", false));

        let cc = subtitle_extraction_strategies("eia_608", false);
        assert!(!cc.iter().any(|&(c, _, _)| c == "copy"));
        assert_eq!(cc[0], ("srt", "srt", false));
    }
}
