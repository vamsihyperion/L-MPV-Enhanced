//! DXGI GPU adapter enumeration, selection persistence, smart workload routing,
//! and live video/HDR/sync/shader-chain controls for L-MPV Enhanced.

use serde::{Deserialize, Serialize};
use tauri::{AppHandle, State};

use crate::commands::{AppSettings, PlayerState};

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct GpuAdapterInfo {
    pub name: String,
    pub vendor_id: u32,
    pub vendor_name: String,
    pub dedicated_vram_mb: u64,
    pub is_discrete: bool,
    pub is_software: bool,
}

#[derive(Debug, Clone, Serialize)]
pub struct GpuSettingsState {
    pub mode: String,
    pub selected_adapter: String,
    pub active_adapter: String,
    pub recommended_mode: String,
    pub adapters: Vec<GpuAdapterInfo>,
}

#[derive(Debug, Clone, Serialize)]
pub struct GpuApplyResult {
    pub mode: String,
    pub target_adapter: String,
    pub applied_live: bool,
    pub needs_restart: bool,
}

#[derive(Debug, Clone, Serialize, Default)]
pub struct VideoMenuState {
    pub hwdec: String,
    pub video_sync: String,
    pub tone_mapping: String,
    pub hdr_compute_peak: String,
    pub target_colorspace_hint: String,
    pub target_trc: String,
    pub target_peak: String,
    pub gamut_mapping_mode: String,
    pub icc_profile_auto: String,
    pub deband: String,
    pub deinterlace: String,
    pub interpolation: String,
    pub video_aspect_override: String,
    pub brightness: f64,
    pub contrast: f64,
    pub saturation: f64,
    pub gamma: f64,
    pub hue: f64,
    pub sharpen: f64,
    pub zoom: f64,
    pub edition: i64,
    pub edition_count: i64,
    pub edition_titles: Vec<String>,
    pub ytdl_format: String,
    pub is_stream: bool,
    pub vo: String,
    pub display_hdr_supported: bool,
    pub display_hdr_enabled: bool,
    pub audio_exclusive: String,
    pub audio_spdif: String,
    pub audio_delay: f64,
    pub sub_delay: f64,
    pub panscan: f64,
    pub ab_loop_a: String,
    pub ab_loop_b: String,
    pub audio_codec_name: String,
    pub audio_sample_rate: f64,
    pub audio_out_format: String,
    pub audio_out_sample_rate: f64,
    pub mpv_version: String,
}

/// Detects Windows display HDR capability and whether HDR is currently enabled
/// in Windows Display Settings using `DisplayConfigGetDeviceInfo`
/// (`DISPLAYCONFIG_DEVICE_INFO_GET_ADVANCED_COLOR_INFO`).
/// Returns `(hdr_supported, hdr_enabled)`.
pub fn detect_windows_hdr_panel() -> (bool, bool) {
    #[cfg(windows)]
    {
        #[repr(C)]
        #[derive(Clone, Copy, Default)]
        struct Luid {
            low_part: u32,
            high_part: i32,
        }
        #[repr(C)]
        #[derive(Clone, Copy, Default)]
        struct DisplayConfigPathSourceInfo {
            adapter_id: Luid,
            id: u32,
            mode_info_idx: u32,
            status_flags: u32,
        }
        #[repr(C)]
        #[derive(Clone, Copy, Default)]
        struct DisplayConfigRational {
            numerator: u32,
            denominator: u32,
        }
        #[repr(C)]
        #[derive(Clone, Copy, Default)]
        struct DisplayConfigPathTargetInfo {
            adapter_id: Luid,
            id: u32,
            mode_info_idx: u32,
            output_technology: u32,
            rotation: u32,
            scaling: u32,
            refresh_rate: DisplayConfigRational,
            scan_line_ordering: u32,
            target_available: i32,
            status_flags: u32,
        }
        #[repr(C)]
        #[derive(Clone, Copy, Default)]
        struct DisplayConfigPathInfo {
            source_info: DisplayConfigPathSourceInfo,
            target_info: DisplayConfigPathTargetInfo,
            flags: u32,
        }
        #[repr(C)]
        #[derive(Clone, Copy)]
        struct DisplayConfigModeInfo {
            _raw: [u8; 64],
        }
        impl Default for DisplayConfigModeInfo {
            fn default() -> Self {
                Self { _raw: [0u8; 64] }
            }
        }
        #[repr(C)]
        #[derive(Clone, Copy, Default)]
        struct DisplayConfigDeviceInfoHeader {
            info_type: i32,
            size: u32,
            adapter_id: Luid,
            id: u32,
        }
        #[repr(C)]
        #[derive(Clone, Copy, Default)]
        struct DisplayConfigGetAdvancedColorInfo {
            header: DisplayConfigDeviceInfoHeader,
            value: u32,
            color_encoding: u32,
            bits_per_color_channel: u32,
        }

        const QDC_ONLY_ACTIVE_PATHS: u32 = 0x00000002;
        const DISPLAYCONFIG_DEVICE_INFO_GET_ADVANCED_COLOR_INFO: i32 = 9;

        extern "system" {
            fn GetDisplayConfigBufferSizes(
                flags: u32,
                num_path_array_elements: *mut u32,
                num_mode_info_array_elements: *mut u32,
            ) -> i32;
            fn QueryDisplayConfig(
                flags: u32,
                num_path_array_elements: *mut u32,
                path_array: *mut DisplayConfigPathInfo,
                num_mode_info_array_elements: *mut u32,
                mode_info_array: *mut DisplayConfigModeInfo,
                current_topology_id: *mut u32,
            ) -> i32;
            fn DisplayConfigGetDeviceInfo(
                request_packet: *mut DisplayConfigDeviceInfoHeader,
            ) -> i32;
        }

        unsafe {
            let mut num_paths: u32 = 0;
            let mut num_modes: u32 = 0;
            if GetDisplayConfigBufferSizes(QDC_ONLY_ACTIVE_PATHS, &mut num_paths, &mut num_modes) != 0
                || num_paths == 0
            {
                return (false, false);
            }
            let mut paths = vec![DisplayConfigPathInfo::default(); num_paths as usize];
            let mut modes = vec![DisplayConfigModeInfo::default(); num_modes as usize];
            if QueryDisplayConfig(
                QDC_ONLY_ACTIVE_PATHS,
                &mut num_paths,
                paths.as_mut_ptr(),
                &mut num_modes,
                modes.as_mut_ptr(),
                std::ptr::null_mut(),
            ) != 0
            {
                return (false, false);
            }

            let mut any_supported = false;
            let mut any_enabled = false;
            for path in paths.iter().take(num_paths as usize) {
                let mut info = DisplayConfigGetAdvancedColorInfo {
                    header: DisplayConfigDeviceInfoHeader {
                        info_type: DISPLAYCONFIG_DEVICE_INFO_GET_ADVANCED_COLOR_INFO,
                        size: std::mem::size_of::<DisplayConfigGetAdvancedColorInfo>() as u32,
                        adapter_id: path.target_info.adapter_id,
                        id: path.target_info.id,
                    },
                    value: 0,
                    color_encoding: 0,
                    bits_per_color_channel: 0,
                };
                if DisplayConfigGetDeviceInfo(&mut info.header) == 0 {
                    // bit 0: advancedColorSupported, bit 1: advancedColorEnabled
                    if (info.value & 0x1) != 0 {
                        any_supported = true;
                    }
                    if (info.value & 0x2) != 0 {
                        any_enabled = true;
                    }
                }
            }
            (any_supported, any_enabled)
        }
    }
    #[cfg(not(windows))]
    {
        (false, false)
    }
}

fn vendor_label(vendor_id: u32) -> String {
    match vendor_id {
        0x10DE => "NVIDIA".to_string(),
        0x1002 => "AMD".to_string(),
        0x8086 => "Intel".to_string(),
        0x1414 => "Microsoft".to_string(),
        _ => format!("0x{vendor_id:04X}"),
    }
}

fn is_discrete_heuristic(name: &str, vendor_id: u32, dedicated_vram_mb: u64) -> bool {
    let lower = name.to_ascii_lowercase();
    if vendor_id == 0x10DE {
        return true;
    }
    if lower.contains("arc ") || lower.contains("radeon rx") || lower.contains("rtx") || lower.contains("gtx") || lower.contains("quadro") {
        return true;
    }
    if lower.contains("radeon(tm) graphics") || lower.contains("uhd graphics") || lower.contains("iris") {
        return dedicated_vram_mb >= 3072;
    }
    dedicated_vram_mb >= 2048
}

/// Enumerates hardware GPUs via DXGI (`CreateDXGIFactory1`).
/// Skips software fallback adapters (e.g. Microsoft Basic Render Driver).
#[cfg(windows)]
pub fn enumerate_gpus() -> Vec<GpuAdapterInfo> {
    use windows::Win32::Graphics::Dxgi::{
        CreateDXGIFactory1, IDXGIFactory1, DXGI_ADAPTER_DESC1, DXGI_ADAPTER_FLAG_SOFTWARE,
    };

    let mut out = Vec::new();
    let Ok(factory) = (unsafe { CreateDXGIFactory1::<IDXGIFactory1>() }) else {
        return out;
    };

    let mut idx = 0u32;
    while let Ok(adapter) = unsafe { factory.EnumAdapters1(idx) } {
        idx += 1;
        let mut desc = DXGI_ADAPTER_DESC1::default();
        if unsafe { adapter.GetDesc1(&mut desc) }.is_err() {
            continue;
        }
        let is_software = (desc.Flags & (DXGI_ADAPTER_FLAG_SOFTWARE.0 as u32)) != 0;
        if is_software {
            continue;
        }
        let end = desc
            .Description
            .iter()
            .position(|&c| c == 0)
            .unwrap_or(desc.Description.len());
        let name = String::from_utf16_lossy(&desc.Description[..end])
            .trim()
            .to_string();
        if name.is_empty() {
            continue;
        }
        let dedicated_vram_mb = (desc.DedicatedVideoMemory as u64) / (1024 * 1024);
        let is_discrete = is_discrete_heuristic(&name, desc.VendorId, dedicated_vram_mb);
        // Deduplicate identical names (some hybrid systems report mirror entries)
        if out.iter().any(|g: &GpuAdapterInfo| g.name.eq_ignore_ascii_case(&name)) {
            continue;
        }
        out.push(GpuAdapterInfo {
            name,
            vendor_id: desc.VendorId,
            vendor_name: vendor_label(desc.VendorId),
            dedicated_vram_mb,
            is_discrete,
            is_software,
        });
    }
    out
}

#[cfg(not(windows))]
pub fn enumerate_gpus() -> Vec<GpuAdapterInfo> {
    Vec::new()
}

/// Picks the preferred adapter name for startup based on `gpu_mode` and `gpu_adapter`.
/// In `"smart"` mode, prefers dGPU when Liquid Glass theme is active so 4K/HDR/blur
/// never spills an iGPU's 512 MB VRAM pool.
pub fn resolve_startup_adapter(settings: &AppSettings) -> Option<GpuAdapterInfo> {
    let adapters = enumerate_gpus();
    if adapters.is_empty() {
        return None;
    }
    let mode = settings
        .gpu_mode
        .as_deref()
        .unwrap_or("smart")
        .to_ascii_lowercase();
    let is_glass = settings.ui.player_interface_theme.as_deref() == Some("glass");

    match mode.as_str() {
        "dgpu" => adapters
            .iter()
            .filter(|g| g.is_discrete)
            .max_by_key(|g| g.dedicated_vram_mb)
            .cloned()
            .or_else(|| adapters.first().cloned()),
        "igpu" => adapters
            .iter()
            .filter(|g| !g.is_discrete)
            .min_by_key(|g| g.dedicated_vram_mb)
            .cloned()
            .or_else(|| adapters.first().cloned()),
        "custom" => {
            if let Some(ref wanted) = settings.gpu_adapter {
                if let Some(found) = adapters
                    .iter()
                    .find(|g| g.name.eq_ignore_ascii_case(wanted))
                {
                    return Some(found.clone());
                }
            }
            adapters.first().cloned()
        }
        _ => {
            // Smart mode: use dGPU when glass UI is active or if dGPU is the only heavy option.
            if is_glass {
                if let Some(dgpu) = adapters
                    .iter()
                    .filter(|g| g.is_discrete)
                    .max_by_key(|g| g.dedicated_vram_mb)
                {
                    return Some(dgpu.clone());
                }
            }
            adapters
                .iter()
                .filter(|g| !g.is_discrete)
                .min_by_key(|g| g.dedicated_vram_mb)
                .cloned()
                .or_else(|| adapters.first().cloned())
        }
    }
}

/// Returns recommended hardware decoder token for a given adapter.
pub fn recommended_hwdec_for_adapter(adapter: &GpuAdapterInfo) -> &'static str {
    #[cfg(windows)]
    {
        if adapter.vendor_id == 0x10DE {
            "nvdec"
        } else {
            "d3d11va"
        }
    }
    #[cfg(not(windows))]
    {
        let _ = adapter;
        "auto-safe"
    }
}

#[tauri::command]
pub fn list_gpu_adapters() -> Vec<GpuAdapterInfo> {
    enumerate_gpus()
}

#[tauri::command]
pub fn get_gpu_settings(state: State<'_, PlayerState>) -> GpuSettingsState {
    let settings = AppSettings::load_portable();
    let adapters = enumerate_gpus();
    let mode = settings
        .gpu_mode
        .clone()
        .unwrap_or_else(|| "smart".to_string());
    let selected_adapter = settings.gpu_adapter.clone().unwrap_or_default();
    #[cfg(windows)]
    let active_adapter = state
        .mpv
        .get_property_string("d3d11-adapter")
        .unwrap_or_default();
    #[cfg(not(windows))]
    let active_adapter = String::new();
    let active_resolved = if !active_adapter.is_empty() {
        active_adapter
    } else {
        resolve_startup_adapter(&settings)
            .map(|g| g.name)
            .unwrap_or_default()
    };
    let recommended_mode = if settings.ui.player_interface_theme.as_deref() == Some("glass") {
        "dgpu".to_string()
    } else {
        "smart".to_string()
    };

    GpuSettingsState {
        mode,
        selected_adapter,
        active_adapter: active_resolved,
        recommended_mode,
        adapters,
    }
}

#[tauri::command]
pub fn set_gpu_mode(
    state: State<'_, PlayerState>,
    mode: String,
    adapter: Option<String>,
) -> Result<GpuApplyResult, String> {
    let norm_mode = match mode.to_ascii_lowercase().as_str() {
        "smart" | "igpu" | "dgpu" | "custom" => mode.to_ascii_lowercase(),
        _ => "smart".to_string(),
    };

    let updated_settings = AppSettings::update_portable(|settings| {
        settings.gpu_mode = Some(norm_mode.clone());
        settings.gpu_adapter = adapter.clone().filter(|s| !s.trim().is_empty());
    })?;

    let target = resolve_startup_adapter(&updated_settings);
    let target_name = target.as_ref().map(|g| g.name.clone()).unwrap_or_default();

    // Update hwdec to match adapter cleanly when user is on auto/nvdec/d3d11va.
    #[cfg(windows)]
    if let Some(ref gpu) = target {
        let cur_hwdec = state
            .mpv
            .get_property_string("hwdec")
            .unwrap_or_default()
            .to_ascii_lowercase();
        if cur_hwdec == "nvdec" && gpu.vendor_id != 0x10DE {
            let _ = state.mpv.set_property_string("hwdec", "d3d11va");
        } else if cur_hwdec == "auto-safe" || cur_hwdec.is_empty() {
            let _ = state
                .mpv
                .set_property_string("hwdec", recommended_hwdec_for_adapter(gpu));
        }
    }

    // Attempt live d3d11-adapter update + VO reinit preserving position and pause state.
    let mut applied_live = false;
    #[cfg(windows)]
    if !target_name.is_empty() {
        let was_paused = state
            .mpv
            .get_property_string("pause")
            .unwrap_or_default()
            == "yes";
        let pos = state.mpv.get_property_double("time-pos").ok();
        let cur_vo = state
            .mpv
            .get_property_string("vo")
            .unwrap_or_else(|_| "gpu-next".to_string());

        if state
            .mpv
            .set_property_string("d3d11-adapter", &target_name)
            .is_ok()
        {
            let _ = state.mpv.set_property_string("vo", "null");
            std::thread::sleep(std::time::Duration::from_millis(80));
            let restore_vo = if cur_vo.is_empty() || cur_vo == "null" {
                "gpu-next"
            } else {
                &cur_vo
            };
            if state.mpv.set_property_string("vo", restore_vo).is_ok() {
                applied_live = true;
                if let Some(t) = pos {
                    if t > 0.0 {
                        let _ = state.mpv.set_property_double("time-pos", t);
                    }
                }
                if was_paused {
                    let _ = state.mpv.set_property_string("pause", "yes");
                }
            }
        }
    }
    #[cfg(not(windows))]
    {
        let _ = &state;
        applied_live = true;
    }

    Ok(GpuApplyResult {
        mode: norm_mode,
        target_adapter: target_name,
        applied_live,
        needs_restart: !applied_live,
    })
}

/// Relaunches `l-mpv.exe` cleanly so the new DXGI adapter initializes at startup.
#[tauri::command]
pub fn restart_player_with_current_file(
    state: State<'_, PlayerState>,
    app: AppHandle,
) -> Result<(), String> {
    let exe = std::env::current_exe().map_err(|e| format!("Failed to locate exe: {e}"))?;
    let path = state
        .mpv
        .get_property_string("path")
        .unwrap_or_default();
    let mut cmd = std::process::Command::new(exe);
    if !path.is_empty() && std::path::Path::new(&path).exists() {
        cmd.arg(path);
    }
    cmd.spawn()
        .map_err(|e| format!("Failed to relaunch player: {e}"))?;
    app.exit(0);
    Ok(())
}

/// Sets mpv `video-sync` frame pacing mode.
#[tauri::command]
pub fn set_video_sync_mode(
    state: State<'_, PlayerState>,
    mode: String,
) -> Result<(), String> {
    let allowed = [
        "audio",
        "display-resample",
        "display-resample-vdrop",
        "display-tempo",
        "desync",
    ];
    if !allowed.contains(&mode.as_str()) {
        return Err(format!("Unsupported video-sync mode: {mode}"));
    }
    state.mpv.set_property_string("video-sync", &mode)
}

/// Sets an HDR / tone-mapping option directly on mpv.
#[tauri::command]
pub fn set_hdr_option(
    state: State<'_, PlayerState>,
    key: String,
    value: String,
) -> Result<(), String> {
    let allowed = [
        "tone-mapping",
        "hdr-compute-peak",
        "target-colorspace-hint",
        "target-trc",
        "target-peak",
        "gamut-mapping-mode",
    ];
    if !allowed.contains(&key.as_str()) {
        return Err(format!("Unsupported HDR option: {key}"));
    }
    match state.mpv.set_property_string(&key, &value) {
        Ok(()) => Ok(()),
        Err(err)
            if (key == "gamut-mapping-mode" || key == "target-colorspace-hint")
                && err.contains("code -8") =>
        {
            crate::logging::log_warn(
                "hdr",
                &format!("Skipping unsupported option '{key}' on older libmpv: {err}"),
            );
            Ok(())
        }
        Err(err) => Err(err),
    }
}

/// Sets an allow-listed video/color/FX property on mpv.
#[tauri::command]
pub fn set_video_property(
    state: State<'_, PlayerState>,
    key: String,
    value: String,
) -> Result<(), String> {
    let allowed = [
        "icc-profile-auto",
        "deband",
        "deinterlace",
        "interpolation",
        "video-aspect-override",
        "brightness",
        "contrast",
        "saturation",
        "gamma",
        "hue",
        "sharpen",
        "video-zoom",
        "panscan",
        "edition",
        "audio-exclusive",
        "audio-spdif",
        "volume",
        "volume-max",
        "audio-delay",
        "sub-delay",
        "ab-loop-a",
        "ab-loop-b",
    ];
    if !allowed.contains(&key.as_str()) {
        return Err(format!("Unsupported video property: {key}"));
    }
    if key == "deinterlace" {
        return state.mpv.set_deinterlace_mode(&value);
    }
    #[cfg(target_os = "linux")]
    if key == "audio-exclusive" {
        return Ok(());
    }
    // Safety guard: native DoP (`audio-spdif=dsd`) requires WASAPI Exclusive + 100% unity volume
    // + zero `af` filters (Peak Limiter / Normalization would force DSD→PCM decoding).
    if key == "audio-spdif" && value.to_ascii_lowercase().contains("dsd") {
        #[cfg(windows)]
        let _ = state.mpv.set_property_string("audio-exclusive", "yes");
        let _ = state.mpv.set_property_string("volume", "100");
        let _ = state.mpv.set_property_string("af", "");
    }
    state.mpv.set_property_string(&key, &value)?;
    if matches!(key.as_str(), "audio-exclusive" | "audio-spdif") {
        let _ = state.mpv.command("ao-reload");
    }
    Ok(())
}

/// Executes a raw mpv input.conf command string (e.g. `add contrast 2`, `cycle deband`).
#[tauri::command]
pub fn run_mpv_command(
    state: State<'_, PlayerState>,
    command: String,
) -> Result<(), String> {
    let trimmed = command.trim();
    if trimmed.is_empty() {
        return Err("Empty mpv command".to_string());
    }
    state.mpv.command(trimmed)
}

/// Reads current video, HDR, color, sync, and edition state for context menu checkmarks.
#[tauri::command]
pub fn get_video_menu_state(state: State<'_, PlayerState>) -> VideoMenuState {
    let mpv = &state.mpv;
    let s = |k: &str| mpv.get_property_string(k).unwrap_or_default();
    let d = |k: &str| mpv.get_property_double(k).unwrap_or(0.0);
    let i = |k: &str| {
        mpv.get_property_string(k)
            .ok()
            .and_then(|v| v.trim().parse::<i64>().ok())
            .unwrap_or(0)
    };
    let path_lower = s("path").to_ascii_lowercase();
    let is_stream = path_lower.starts_with("http://")
        || path_lower.starts_with("https://")
        || path_lower.starts_with("rtmp://")
        || path_lower.starts_with("rtsp://");
    let edition_count = i("edition-list/count");
    let (display_hdr_supported, display_hdr_enabled) = detect_windows_hdr_panel();
    let capped = edition_count.clamp(0, 50) as usize;
    let mut edition_titles = Vec::with_capacity(capped);
    for idx in 0..capped {
        let title = s(&format!("edition-list/{idx}/title"));
        edition_titles.push(if title.trim().is_empty() {
            format!("Edition {}", idx + 1)
        } else {
            title.trim().to_string()
        });
    }
    VideoMenuState {
        hwdec: s("hwdec"),
        video_sync: s("video-sync"),
        tone_mapping: s("tone-mapping"),
        hdr_compute_peak: s("hdr-compute-peak"),
        target_colorspace_hint: s("target-colorspace-hint"),
        target_trc: s("target-trc"),
        target_peak: s("target-peak"),
        gamut_mapping_mode: s("gamut-mapping-mode"),
        icc_profile_auto: s("icc-profile-auto"),
        deband: s("deband"),
        deinterlace: s("deinterlace"),
        interpolation: s("interpolation"),
        video_aspect_override: s("video-aspect-override"),
        brightness: d("brightness"),
        contrast: d("contrast"),
        saturation: d("saturation"),
        gamma: d("gamma"),
        hue: d("hue"),
        sharpen: d("sharpen"),
        zoom: d("video-zoom"),
        edition: i("edition"),
        edition_count,
        edition_titles,
        ytdl_format: s("ytdl-format"),
        is_stream,
        vo: s("vo"),
        display_hdr_supported,
        display_hdr_enabled,
        audio_exclusive: s("audio-exclusive"),
        audio_spdif: s("audio-spdif"),
        audio_delay: d("audio-delay"),
        sub_delay: d("sub-delay"),
        panscan: d("panscan"),
        ab_loop_a: s("ab-loop-a"),
        ab_loop_b: s("ab-loop-b"),
        audio_codec_name: s("audio-codec-name"),
        audio_sample_rate: d("audio-params/samplerate"),
        audio_out_format: s("audio-out-params/format"),
        audio_out_sample_rate: d("audio-out-params/samplerate"),
        mpv_version: s("mpv-version"),
    }
}

/// Toggles Dolby Vision Safe Mode by switching `vo` between `"gpu"` (ignores broken
/// Profile 4/7 dual-layer RPU metadata, using clean HDR10/PQ base layer like VLC/WMP)
/// and `"gpu-next"` (full libplacebo Dolby Vision tone-mapping).
#[tauri::command]
pub fn set_dv_safe_mode(
    state: State<'_, PlayerState>,
    enabled: bool,
) -> Result<String, String> {
    #[cfg(target_os = "linux")]
    {
        // On Linux we embed via `vo=libmpv` inside a GTK3 GLArea. Switching `vo` to
        // "gpu" or "gpu-next" tears the video out into a separate stock mpv window.
        // Keep `vo=libmpv` and apply clean SDR/HDR10 tone-mapping properties instead.
        if enabled {
            let _ = state.mpv.set_property_string("hdr-compute-peak", "no");
            let _ = state.mpv.set_property_string("tone-mapping", "bt.2390");
            let _ = state.mpv.set_property_string("target-prim", "bt.709");
            let _ = state.mpv.set_property_string("target-trc", "bt.1886");
            let _ = state.mpv.set_property_string("gamut-mapping-mode", "perceptual");
        } else {
            let _ = state.mpv.set_property_string("hdr-compute-peak", "auto");
            let _ = state.mpv.set_property_string("tone-mapping", "auto");
            let _ = state.mpv.set_property_string("target-prim", "auto");
            let _ = state.mpv.set_property_string("target-trc", "auto");
            let _ = state.mpv.set_property_string("gamut-mapping-mode", "auto");
        }
        return Ok("libmpv".to_string());
    }

    #[cfg(not(target_os = "linux"))]
    {
        let target_vo = if enabled { "gpu" } else { "gpu-next" };
        let pos = state.mpv.get_property_double("time-pos").ok();
        let was_paused = state
            .mpv
            .get_property_string("pause")
            .unwrap_or_default()
            == "yes";
        state.mpv.set_property_string("vo", target_vo)?;
        if let Some(t) = pos {
            if t > 0.0 {
                let _ = state.mpv.set_property_double("time-pos", t);
            }
        }
        if was_paused {
            let _ = state.mpv.set_property_string("pause", "yes");
        }
        Ok(target_vo.to_string())
    }
}

/// Sets max YouTube / yt-dlp stream resolution in real-time (e.g. `2160`, `1440`, `1080`, `720`, `480`, `360`, or `0` for Auto/Best),
/// reloading the active HTTP/YouTube stream at the current `time-pos`.
#[tauri::command]
pub fn set_ytdl_quality(
    state: State<'_, PlayerState>,
    max_height: u32,
) -> Result<(), String> {
    let fmt = if max_height == 0 {
        "bestvideo*+bestaudio/best".to_string()
    } else {
        format!("bestvideo*[height<={max_height}]+bestaudio/best[height<={max_height}]/best")
    };
    state.mpv.set_property_string("ytdl-format", &fmt)?;

    let path = state.mpv.get_property_string("path").unwrap_or_default();
    let lower = path.to_ascii_lowercase();
    if lower.starts_with("http://") || lower.starts_with("https://") {
        let pos = state.mpv.get_property_double("time-pos").unwrap_or(0.0);
        let was_paused = state.mpv.get_property_string("pause").unwrap_or_default() == "yes";
        let escaped = path.replace('\\', "\\\\").replace('"', "\\\"");
        let _ = state.mpv.command(&format!("loadfile \"{escaped}\" replace"));
        if pos > 1.0 {
            std::thread::sleep(std::time::Duration::from_millis(250));
            let _ = state.mpv.set_property_double("time-pos", pos);
        }
        if was_paused {
            let _ = state.mpv.set_property_string("pause", "yes");
        }
    }
    Ok(())
}

/// Applies an ordered chain of GLSL shaders (for Anime4K Mode A/B/C/A+A/B+B/C+A),
/// preserving internal `floating_glass.glsl` if active.
#[tauri::command]
pub fn set_glsl_shader_chain(
    state: State<'_, PlayerState>,
    rel_paths: Vec<String>,
) -> Result<usize, String> {
    let shaders_root = crate::default_shaders::shaders_dir()?;

    let existing = state
        .mpv
        .get_property_string("glsl-shaders")
        .unwrap_or_default();
    let glass_entries: Vec<String> = existing
        .split(';')
        .map(|s| s.trim().to_string())
        .filter(|s| !s.is_empty() && s.to_ascii_lowercase().contains("floating_glass.glsl"))
        .collect();

    let mut next_entries = Vec::new();
    let mut applied = 0usize;
    for rel in rel_paths {
        let trimmed = rel.trim();
        if trimmed.is_empty() {
            continue;
        }
        let full = shaders_root.join(trimmed);
        if full.is_file() {
            next_entries.push(full.to_string_lossy().replace('\\', "/"));
            applied += 1;
        }
    }
    next_entries.extend(glass_entries);
    state
        .mpv
        .set_property_string("glsl-shaders", &next_entries.join(";"))?;
    Ok(applied)
}
