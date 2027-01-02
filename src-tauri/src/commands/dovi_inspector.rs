//! Optional Dolby Vision (`dovi_tool`) / HDR10+ (`hdr10plus_parser`) bitstream
//! inspector and zero-dependency FFmpeg auto-crop (`cropdetect`) commands.
//!
//! No third-party binaries are committed or bundled by this module. Optional
//! external tools (`dovi_tool`, `hdr10plus_parser`) are discovered under
//! `<app_dir>/tools/`, `<data_dir>/tools/`, or system `PATH`.

use crate::commands::types::{get_app_dir, get_data_dir, PlayerState};
use serde::Serialize;
use std::collections::HashMap;
use std::path::{Path, PathBuf};
use std::process::{Command, Stdio};
use tauri::State;

#[cfg(windows)]
use std::os::windows::process::CommandExt;

#[cfg(windows)]
const CREATE_NO_WINDOW: u32 = 0x0800_0000;

#[derive(Debug, Clone, PartialEq, Eq, Serialize)]
pub struct CropRect {
    pub w: u32,
    pub h: u32,
    pub x: u32,
    pub y: u32,
    pub filter: String,
}

#[derive(Debug, Clone, Serialize)]
pub struct DoviToolsAvailability {
    pub dovi_tool_available: bool,
    pub dovi_tool_path: Option<String>,
    pub hdr10plus_parser_available: bool,
    pub hdr10plus_parser_path: Option<String>,
}

#[derive(Debug, Clone, Serialize)]
pub struct DynamicHdrInspection {
    pub dovi_tool_available: bool,
    pub hdr10plus_parser_available: bool,
    pub has_dovi_rpu: bool,
    pub has_hdr10plus_sei: bool,
    pub summary: String,
}

fn tool_bin_name(base: &str) -> String {
    if cfg!(windows) {
        format!("{base}.exe")
    } else {
        base.to_string()
    }
}

fn find_optional_tool(base: &str) -> Option<PathBuf> {
    let exe_name = tool_bin_name(base);
    if let Ok(app_dir) = get_app_dir() {
        let p = app_dir.join("tools").join(&exe_name);
        if p.is_file() {
            return Some(p);
        }
        let p_flat = app_dir.join(&exe_name);
        if p_flat.is_file() {
            return Some(p_flat);
        }
    }
    if let Ok(data_dir) = get_data_dir() {
        let p = data_dir.join("tools").join(&exe_name);
        if p.is_file() {
            return Some(p);
        }
    }
    if let Some(paths) = std::env::var_os("PATH") {
        for dir in std::env::split_paths(&paths) {
            let p = dir.join(&exe_name);
            if p.is_file() {
                return Some(p);
            }
        }
    }
    None
}

fn hide_window(cmd: &mut Command) {
    #[cfg(windows)]
    {
        cmd.creation_flags(CREATE_NO_WINDOW);
    }
    let _ = cmd;
}

/// Parses FFmpeg `cropdetect` stderr lines and returns the most frequent `crop=w:h:x:y` rect.
pub fn parse_cropdetect_stderr(stderr: &str) -> Option<CropRect> {
    let mut counts: HashMap<(u32, u32, u32, u32), usize> = HashMap::new();
    for line in stderr.lines() {
        let Some(pos) = line.find("crop=") else {
            continue;
        };
        let after = &line[pos + 5..];
        let token = after.split_whitespace().next().unwrap_or("");
        let parts: Vec<&str> = token.split(':').collect();
        if parts.len() != 4 {
            continue;
        }
        if let (Ok(w), Ok(h), Ok(x), Ok(y)) = (
            parts[0].parse::<u32>(),
            parts[1].parse::<u32>(),
            parts[2].parse::<u32>(),
            parts[3].parse::<u32>(),
        ) {
            if w >= 64 && h >= 64 {
                *counts.entry((w, h, x, y)).or_insert(0) += 1;
            }
        }
    }
    let ((w, h, x, y), _) = counts.into_iter().max_by_key(|(_, c)| *c)?;
    Some(CropRect {
        w,
        h,
        x,
        y,
        filter: format!("crop={w}:{h}:{x}:{y}"),
    })
}

/// Detects baked-in letterbox/pillarbox black bars using the bundled FFmpeg `cropdetect`
/// filter and optionally applies `@autocrop` immediately to the active mpv video pipeline.
#[tauri::command]
pub async fn detect_and_apply_video_crop(
    state: State<'_, PlayerState>,
    path: String,
    position_sec: Option<f64>,
) -> Result<Option<CropRect>, String> {
    let trimmed = path.trim().to_string();
    if trimmed.is_empty() || trimmed.contains("://") || !Path::new(&trimmed).is_file() {
        return Err("Auto-crop requires a local video file.".to_string());
    }

    let src_w = state
        .mpv
        .get_property_string("width")
        .ok()
        .and_then(|s| s.trim().parse::<u32>().ok())
        .unwrap_or(0);
    let src_h = state
        .mpv
        .get_property_string("height")
        .ok()
        .and_then(|s| s.trim().parse::<u32>().ok())
        .unwrap_or(0);
    let seek_pos = position_sec
        .filter(|p| p.is_finite() && *p >= 0.0)
        .unwrap_or_else(|| state.mpv.get_property_double("time-pos").unwrap_or(0.0).max(0.0));

    let ffmpeg = super::heatmap::resolve_ffmpeg_path();
    let detect_res = tauri::async_runtime::spawn_blocking(move || -> Result<Option<CropRect>, String> {
        let mut cmd = Command::new(&ffmpeg);
        hide_window(&mut cmd);
        cmd.arg("-hide_banner")
            .arg("-nostats")
            .arg("-ss")
            .arg(format!("{seek_pos:.2}"))
            .arg("-i")
            .arg(&trimmed)
            .arg("-frames:v")
            .arg("45")
            .arg("-vf")
            .arg("cropdetect=24:16:0")
            .arg("-an")
            .arg("-sn")
            .arg("-f")
            .arg("null")
            .arg("-")
            .stdout(Stdio::null())
            .stderr(Stdio::piped());

        let out = cmd
            .output()
            .map_err(|e| format!("Failed to run FFmpeg cropdetect: {e}"))?;
        let stderr = String::from_utf8_lossy(&out.stderr);
        Ok(parse_cropdetect_stderr(&stderr))
    })
    .await
    .map_err(|e| format!("Auto-crop task failed: {e}"))??;

    let Some(rect) = detect_res else {
        return Ok(None);
    };

    // Ignore trivial <= 8 px differences (no meaningful black bars).
    if src_w > 0 && src_h > 0 && rect.w >= src_w.saturating_sub(8) && rect.h >= src_h.saturating_sub(8) {
        let _ = state.mpv.command("vf remove @autocrop");
        return Ok(None);
    }

    let _ = state.mpv.command("vf remove @autocrop");
    state
        .mpv
        .command(&format!("vf add @autocrop:{}", rect.filter))?;
    Ok(Some(rect))
}

/// Removes any active `@autocrop` video filter applied by `detect_and_apply_video_crop`.
#[tauri::command]
pub fn clear_video_crop(state: State<'_, PlayerState>) -> Result<(), String> {
    let _ = state.mpv.command("vf remove @autocrop");
    Ok(())
}

/// Reports whether optional `dovi_tool` and `hdr10plus_parser` CLIs are available locally.
#[tauri::command]
pub fn probe_dovi_tools_available() -> DoviToolsAvailability {
    let dovi = find_optional_tool("dovi_tool");
    let hdr10p = find_optional_tool("hdr10plus_parser");
    DoviToolsAvailability {
        dovi_tool_available: dovi.is_some(),
        dovi_tool_path: dovi.map(|p| p.to_string_lossy().to_string()),
        hdr10plus_parser_available: hdr10p.is_some(),
        hdr10plus_parser_path: hdr10p.map(|p| p.to_string_lossy().to_string()),
    }
}

/// Non-destructively probes a short HEVC Annex-B sample via optional `dovi_tool` and/or
/// `hdr10plus_parser` (zero temp files, never modifies the source video).
#[tauri::command]
pub async fn inspect_video_dynamic_hdr(path: String) -> Result<DynamicHdrInspection, String> {
    let trimmed = path.trim().to_string();
    if trimmed.is_empty() || trimmed.contains("://") || !Path::new(&trimmed).is_file() {
        return Err("Dynamic HDR inspection requires a local video file.".to_string());
    }

    let dovi_bin = find_optional_tool("dovi_tool");
    let hdr10p_bin = find_optional_tool("hdr10plus_parser");
    let ffmpeg = super::heatmap::resolve_ffmpeg_path();

    tauri::async_runtime::spawn_blocking(move || -> Result<DynamicHdrInspection, String> {
        let mut has_dovi_rpu = false;
        let mut has_hdr10plus_sei = false;
        let mut notes: Vec<String> = Vec::new();

        if let Some(ref tool) = dovi_bin {
            let mut ff = Command::new(&ffmpeg);
            hide_window(&mut ff);
            ff.args(["-hide_banner", "-loglevel", "error", "-t", "4", "-i", &trimmed, "-map", "0:v:0", "-c", "copy", "-bsf:v", "hevc_mp4toannexb", "-f", "hevc", "-"])
                .stdout(Stdio::piped())
                .stderr(Stdio::null());
            if let Ok(mut ff_child) = ff.spawn() {
                if let Some(ff_out) = ff_child.stdout.take() {
                    let mut dt = Command::new(tool);
                    hide_window(&mut dt);
                    dt.args(["info", "-s", "-"])
                        .stdin(ff_out)
                        .stdout(Stdio::piped())
                        .stderr(Stdio::piped());
                    if let Ok(out) = dt.output() {
                        let txt = format!(
                            "{}\n{}",
                            String::from_utf8_lossy(&out.stdout),
                            String::from_utf8_lossy(&out.stderr)
                        );
                        let low = txt.to_ascii_lowercase();
                        if low.contains("profile") && (low.contains("rpu") || low.contains("dolby vision")) {
                            has_dovi_rpu = true;
                            if let Some(line) = txt.lines().find(|l| l.to_ascii_lowercase().contains("profile")) {
                                notes.push(line.trim().to_string());
                            }
                        }
                    }
                }
                let _ = ff_child.kill();
                let _ = ff_child.wait();
            }
        }

        if let Some(ref tool) = hdr10p_bin {
            let mut ff = Command::new(&ffmpeg);
            hide_window(&mut ff);
            ff.args(["-hide_banner", "-loglevel", "error", "-t", "4", "-i", &trimmed, "-map", "0:v:0", "-c", "copy", "-bsf:v", "hevc_mp4toannexb", "-f", "hevc", "-"])
                .stdout(Stdio::piped())
                .stderr(Stdio::null());
            if let Ok(mut ff_child) = ff.spawn() {
                if let Some(ff_out) = ff_child.stdout.take() {
                    let mut hp = Command::new(tool);
                    hide_window(&mut hp);
                    hp.args(["--verify", "-"])
                        .stdin(ff_out)
                        .stdout(Stdio::piped())
                        .stderr(Stdio::piped());
                    if let Ok(out) = hp.output() {
                        let txt = format!(
                            "{}\n{}",
                            String::from_utf8_lossy(&out.stdout),
                            String::from_utf8_lossy(&out.stderr)
                        );
                        let low = txt.to_ascii_lowercase();
                        if low.contains("dynamic hdr10+") || low.contains("hdr10+") {
                            has_hdr10plus_sei = true;
                            notes.push("HDR10+ (SMPTE ST 2094-40) SEI verified".to_string());
                        }
                    }
                }
                let _ = ff_child.kill();
                let _ = ff_child.wait();
            }
        }

        let summary = if notes.is_empty() {
            if dovi_bin.is_none() && hdr10p_bin.is_none() {
                "Dynamic HDR bitstream probe requires optional dovi_tool / hdr10plus_parser in tools/ (MediaInfo badges already active).".to_string()
            } else {
                "No dynamic Dolby Vision RPU or HDR10+ SEI detected in initial sample.".to_string()
            }
        } else {
            notes.join(" · ")
        };

        Ok(DynamicHdrInspection {
            dovi_tool_available: dovi_bin.is_some(),
            hdr10plus_parser_available: hdr10p_bin.is_some(),
            has_dovi_rpu,
            has_hdr10plus_sei,
            summary,
        })
    })
    .await
    .map_err(|e| format!("Dynamic HDR inspection task failed: {e}"))?
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn parses_most_frequent_cropdetect_rect() {
        let stderr = r#"
[Parsed_cropdetect_0 @ 0x1] x1:0 x2:3839 y1:276 y2:1883 w:3840 h:1600 x:0 y:280 pts:100 t:0.04 crop=3840:1600:0:280
[Parsed_cropdetect_0 @ 0x1] x1:0 x2:3839 y1:0 y2:2159 w:3840 h:2160 x:0 y:0 pts:200 t:0.08 crop=3840:2160:0:0
[Parsed_cropdetect_0 @ 0x1] x1:0 x2:3839 y1:276 y2:1883 w:3840 h:1600 x:0 y:280 pts:300 t:0.12 crop=3840:1600:0:280
"#;
        let rect = parse_cropdetect_stderr(stderr).expect("should parse crop rect");
        assert_eq!(rect.w, 3840);
        assert_eq!(rect.h, 1600);
        assert_eq!(rect.x, 0);
        assert_eq!(rect.y, 280);
        assert_eq!(rect.filter, "crop=3840:1600:0:280");
    }

    #[test]
    fn returns_none_when_no_crop_lines() {
        assert_eq!(parse_cropdetect_stderr("nothing here"), None);
    }
}
