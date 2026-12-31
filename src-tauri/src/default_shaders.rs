//! Bundled default GLSL upscaling and enhancement shaders.
//!
//! Ensures fresh installs, portable downloads, and auto-updated executables
//! always have the curated default shader pack in `<app_dir>/config/shaders/`
//! without overwriting any user-modified or custom imported shaders.

use std::path::{Path, PathBuf};

const DEFAULT_SHADERS: &[(&str, &[u8])] = &[
    (
        "FSRCNNX_x2_8_0_4_1.glsl",
        include_bytes!("../resources/shaders/FSRCNNX_x2_8_0_4_1.glsl"),
    ),
    (
        "ArtCNN/ArtCNN_C4F32.glsl",
        include_bytes!("../resources/shaders/ArtCNN/ArtCNN_C4F32.glsl"),
    ),
    (
        "AMD_FSR_EASU_rgb_RT.glsl",
        include_bytes!("../resources/shaders/AMD_FSR_EASU_rgb_RT.glsl"),
    ),
    (
        "KrigBilateral.glsl",
        include_bytes!("../resources/shaders/KrigBilateral.glsl"),
    ),
    (
        "SSimSuperRes_RT.glsl",
        include_bytes!("../resources/shaders/SSimSuperRes_RT.glsl"),
    ),
    (
        "adaptive_sharpen_RT.glsl",
        include_bytes!("../resources/shaders/adaptive_sharpen_RT.glsl"),
    ),
    (
        "hdeband.glsl",
        include_bytes!("../resources/shaders/hdeband.glsl"),
    ),
    (
        "Anime4K_Clamp_Highlights.glsl",
        include_bytes!("../resources/shaders/Anime4K_Clamp_Highlights.glsl"),
    ),
    (
        "Anime4K_Restore_CNN_M.glsl",
        include_bytes!("../resources/shaders/Anime4K_Restore_CNN_M.glsl"),
    ),
    (
        "Anime4K_Restore_CNN_Soft_M.glsl",
        include_bytes!("../resources/shaders/Anime4K_Restore_CNN_Soft_M.glsl"),
    ),
    (
        "Anime4K_Upscale_CNN_x2_M.glsl",
        include_bytes!("../resources/shaders/Anime4K_Upscale_CNN_x2_M.glsl"),
    ),
    (
        "Anime4K_Upscale_CNN_x2_S.glsl",
        include_bytes!("../resources/shaders/Anime4K_Upscale_CNN_x2_S.glsl"),
    ),
    (
        "Anime4K_Upscale_Denoise_CNN_x2_M.glsl",
        include_bytes!("../resources/shaders/Anime4K_Upscale_Denoise_CNN_x2_M.glsl"),
    ),
    (
        "Anime4K_AutoDownscalePre_x2.glsl",
        include_bytes!("../resources/shaders/Anime4K_AutoDownscalePre_x2.glsl"),
    ),
    (
        "Anime4K_AutoDownscalePre_x4.glsl",
        include_bytes!("../resources/shaders/Anime4K_AutoDownscalePre_x4.glsl"),
    ),
];

/// Resolves the writable `config/shaders` directory.
///
/// Uses `<app_dir>/config/shaders` when writable (Windows portable/installer,
/// local dev builds). On read-only install dirs (e.g. `/usr/bin` on Linux
/// `.deb`/`.rpm`), falls back to `$XDG_DATA_HOME/l-mpv/config/shaders` or
/// `$HOME/.local/share/l-mpv/config/shaders` (matching `logging.rs`).
pub fn shaders_dir() -> Result<PathBuf, String> {
    let app_dir = crate::commands::get_app_dir()?;
    let primary = app_dir.join("config").join("shaders");
    if is_dir_writable(&primary) {
        return Ok(primary);
    }

    #[cfg(not(windows))]
    {
        let fallback_base = std::env::var_os("XDG_DATA_HOME")
            .filter(|v| !v.is_empty())
            .map(PathBuf::from)
            .or_else(|| {
                std::env::var_os("HOME")
                    .filter(|v| !v.is_empty())
                    .map(|h| PathBuf::from(h).join(".local").join("share"))
            });
        if let Some(base) = fallback_base {
            let fallback = base.join("l-mpv").join("config").join("shaders");
            if std::fs::create_dir_all(&fallback).is_ok() {
                return Ok(fallback);
            }
        }
    }

    Ok(primary)
}

fn is_dir_writable(dir: &Path) -> bool {
    if std::fs::create_dir_all(dir).is_err() {
        return false;
    }
    let probe = dir.join(".lmpv_write_probe");
    match std::fs::write(&probe, b"") {
        Ok(()) => {
            let _ = std::fs::remove_file(&probe);
            true
        }
        Err(_) => false,
    }
}

/// Copies any missing curated shaders into the resolved `config/shaders/` directory.
/// Existing files are left untouched.
pub fn ensure_default_shaders() {
    let Ok(dir) = shaders_dir() else {
        return;
    };
    ensure_default_shaders_in(&dir);
}

fn ensure_default_shaders_in(shaders_root: &Path) {
    for (rel, bytes) in DEFAULT_SHADERS {
        let dest = shaders_root.join(rel);
        if dest.is_file() {
            continue;
        }
        if let Some(parent) = dest.parent() {
            let _ = std::fs::create_dir_all(parent);
        }
        if let Err(err) = std::fs::write(&dest, bytes) {
            eprintln!("[L-MPV] Failed to write default shader {rel}: {err}");
        }
    }
}
