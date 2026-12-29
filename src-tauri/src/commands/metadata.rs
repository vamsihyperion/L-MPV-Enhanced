//! IPC command for fast extraction of media file metadata, cover art, and lyrics.

use crate::metadata::{extract_metadata, MediaMetadataInfo, MetadataExtractOptions};
use lofty::file::TaggedFileExt;
use lofty::probe::Probe;
use lofty::tag::ItemKey;
use serde::Serialize;
use std::path::Path;

#[derive(Debug, Clone, Serialize)]
pub struct LyricLine {
    /// Timestamp in seconds, or None for unsynced plain-text lyrics.
    pub time_secs: Option<f64>,
    pub text: String,
}

#[derive(Debug, Clone, Serialize)]
pub struct LyricsData {
    pub source: String,
    pub synced: bool,
    pub lines: Vec<LyricLine>,
}

fn parse_lrc_timestamp(token: &str) -> Option<f64> {
    // Supports [mm:ss], [mm:ss.xx], [mm:ss.xxx]
    let (mins_s, rest) = token.split_once(':')?;
    let mins: f64 = mins_s.trim().parse().ok()?;
    let secs: f64 = rest.trim().replace(':', ".").parse().ok()?;
    if mins.is_finite() && secs.is_finite() && mins >= 0.0 && secs >= 0.0 {
        Some(mins * 60.0 + secs)
    } else {
        None
    }
}

fn parse_lyrics_text(raw: &str, source: &str) -> Option<LyricsData> {
    let mut synced_lines: Vec<LyricLine> = Vec::new();
    let mut plain_lines: Vec<LyricLine> = Vec::new();

    for raw_line in raw.lines() {
        let trimmed = raw_line.trim();
        if trimmed.is_empty() {
            continue;
        }

        let mut cursor = trimmed;
        let mut timestamps: Vec<f64> = Vec::new();

        while cursor.starts_with('[') {
            if let Some(end) = cursor.find(']') {
                let tag = &cursor[1..end];
                if let Some(ts) = parse_lrc_timestamp(tag) {
                    timestamps.push(ts);
                    cursor = cursor[end + 1..].trim_start();
                    continue;
                }
            }
            break;
        }

        if !timestamps.is_empty() {
            let text = cursor.trim().to_string();
            if !text.is_empty() {
                for ts in timestamps {
                    synced_lines.push(LyricLine {
                        time_secs: Some(ts),
                        text: text.clone(),
                    });
                }
            }
        } else if !(trimmed.starts_with('[') && trimmed.contains(':') && trimmed.ends_with(']')) {
            plain_lines.push(LyricLine {
                time_secs: None,
                text: trimmed.to_string(),
            });
        }
    }

    if !synced_lines.is_empty() {
        synced_lines.sort_by(|a, b| {
            a.time_secs
                .unwrap_or(0.0)
                .partial_cmp(&b.time_secs.unwrap_or(0.0))
                .unwrap_or(std::cmp::Ordering::Equal)
        });
        return Some(LyricsData {
            source: source.to_string(),
            synced: true,
            lines: synced_lines,
        });
    }

    if !plain_lines.is_empty() {
        return Some(LyricsData {
            source: source.to_string(),
            synced: false,
            lines: plain_lines,
        });
    }

    None
}

fn read_sidecar_lrc(media_path: &Path) -> Option<String> {
    let exact = media_path.with_extension("lrc");
    if exact.is_file() {
        if let Ok(content) = std::fs::read_to_string(&exact) {
            if !content.trim().is_empty() {
                return Some(content);
            }
        }
    }
    let stem = media_path.file_stem()?.to_string_lossy().to_lowercase();
    let parent = media_path.parent()?;
    let entries = std::fs::read_dir(parent).ok()?;
    for entry in entries.flatten() {
        let p = entry.path();
        if !p.is_file() {
            continue;
        }
        let is_lrc = p
            .extension()
            .map(|e| e.to_string_lossy().eq_ignore_ascii_case("lrc"))
            .unwrap_or(false);
        if is_lrc {
            let candidate = p
                .file_stem()
                .map(|s| s.to_string_lossy().to_lowercase())
                .unwrap_or_default();
            if candidate == stem {
                if let Ok(content) = std::fs::read_to_string(&p) {
                    if !content.trim().is_empty() {
                        return Some(content);
                    }
                }
            }
        }
    }
    None
}

fn read_embedded_lyrics(media_path: &Path) -> Option<String> {
    let tagged_file = Probe::open(media_path).ok()?.read().ok()?;
    for tag in tagged_file.tags() {
        if let Some(lyrics) = tag.get_string(ItemKey::Lyrics) {
            let trimmed = lyrics.trim();
            if !trimmed.is_empty() {
                return Some(trimmed.to_string());
            }
        }
    }
    None
}

/// Returns media file metadata (title, artist, album, cover art) via Lofty.
#[tauri::command]
pub async fn get_media_metadata(
    path: String,
    include_cover: Option<bool>,
) -> Result<MediaMetadataInfo, String> {
    tokio::task::spawn_blocking(move || {
        let file_path = Path::new(&path);
        let options = MetadataExtractOptions {
            include_cover: include_cover.unwrap_or(false),
            ..Default::default()
        };
        extract_metadata(file_path, &options)
    })
    .await
    .map_err(|e| format!("Metadata extraction thread error: {e}"))
}

/// Extracts synced (.lrc sidecar) or embedded lyrics (Lofty) for an audio/media file.
#[tauri::command]
pub async fn get_audio_lyrics(path: String) -> Result<Option<LyricsData>, String> {
    tokio::task::spawn_blocking(move || {
        let trimmed = path.trim();
        if trimmed.is_empty() || trimmed.contains("://") {
            return None;
        }
        let media_path = Path::new(trimmed);
        if !media_path.is_file() {
            return None;
        }
        if let Some(lrc) = read_sidecar_lrc(media_path) {
            if let Some(parsed) = parse_lyrics_text(&lrc, "lrc") {
                return Some(parsed);
            }
        }
        if let Some(embedded) = read_embedded_lyrics(media_path) {
            if let Some(parsed) = parse_lyrics_text(&embedded, "embedded") {
                return Some(parsed);
            }
        }
        None
    })
    .await
    .map_err(|e| format!("Lyrics extraction thread error: {e}"))
}
