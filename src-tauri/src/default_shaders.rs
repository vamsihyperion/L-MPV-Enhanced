//! Bundled default GLSL upscaling and enhancement shaders.
//!
//! Ensures fresh installs, portable downloads, and auto-updated executables
//! always have the curated default shader pack in `<app_dir>/config/shaders/`
//! without overwriting any user-modified or custom imported shaders.

use std::path::Path;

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

/// Copies any missing curated shaders into `<app_dir>/config/shaders/`.
/// Existing files are left untouched.
pub fn ensure_default_shaders() {
    let Ok(app_dir) = crate::commands::get_app_dir() else {
        return;
    };
    ensure_default_shaders_in(&app_dir.join("config").join("shaders"));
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
