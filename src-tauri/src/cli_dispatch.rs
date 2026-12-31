//! CLI dispatch: secondary-instance forwarding and post-setup startup routing.
//!
//! Moved out of `lib.rs` without behavior changes; `run()` keeps builder
//! wiring and delegates here for window lifecycle decisions.

use crate::app_icon;
use crate::commands::{self, PlayerState};
use crate::liquid_glass;
use crate::logging;
use crate::mediainfo;
use crate::updater;
use crate::analytics;
use tauri::Manager;

/// Result of parsing command-line arguments on launch or secondary invocation.
#[derive(Debug, Clone, Default)]
pub struct ParsedCliArgs {
    /// Path or URL to the media file, if provided in the arguments.
    pub file_path: Option<String>,
    /// Flag to open the MediaInfo window (`--mediainfo`, `-mediainfo`, `/mediainfo`).
    pub open_mediainfo: bool,
    /// Launch in fullscreen (`-f`, `--fullscreen`, `--fs`).
    pub fullscreen: bool,
    /// Initial playback position in seconds (`--start <sec>` / `--start=<sec>`).
    pub start_secs: Option<f64>,
    /// Initial audio volume 0..=200 (`--volume <n>` / `--volume=<n>`).
    pub volume: Option<f64>,
    /// Initial playback speed 0.25..=4.0 (`--speed <n>` / `--speed=<n>`).
    pub speed: Option<f64>,
}

/// Parses seconds or `MM:SS` / `HH:MM:SS` timestamp strings into seconds.
fn parse_time_secs(raw: &str) -> Option<f64> {
    let s = raw.trim();
    if s.is_empty() {
        return None;
    }
    if let Ok(secs) = s.parse::<f64>() {
        return (secs.is_finite() && secs >= 0.0).then_some(secs);
    }
    let parts: Vec<&str> = s.split(':').collect();
    if parts.len() == 2 {
        let m = parts[0].parse::<f64>().ok()?;
        let sec = parts[1].parse::<f64>().ok()?;
        if m >= 0.0 && sec >= 0.0 {
            return Some(m * 60.0 + sec);
        }
    } else if parts.len() == 3 {
        let h = parts[0].parse::<f64>().ok()?;
        let m = parts[1].parse::<f64>().ok()?;
        let sec = parts[2].parse::<f64>().ok()?;
        if h >= 0.0 && m >= 0.0 && sec >= 0.0 {
            return Some(h * 3600.0 + m * 60.0 + sec);
        }
    }
    None
}

/// Universal command-line argument parser.
pub fn parse_cli_args<I: IntoIterator<Item = String>>(args: I) -> ParsedCliArgs {
    let mut parsed = ParsedCliArgs::default();
    let mut iter = args.into_iter().skip(1).peekable();

    while let Some(arg) = iter.next() {
        let lower = arg.to_lowercase();
        if lower == "--mediainfo" || lower == "-mediainfo" || lower == "/mediainfo" {
            parsed.open_mediainfo = true;
        } else if lower == "-f" || lower == "--fullscreen" || lower == "--fs" {
            parsed.fullscreen = true;
        } else if let Some(val) = lower.strip_prefix("--start=") {
            parsed.start_secs = parse_time_secs(val);
        } else if lower == "--start" {
            if let Some(next) = iter.next() {
                parsed.start_secs = parse_time_secs(&next);
            }
        } else if let Some(val) = lower.strip_prefix("--volume=") {
            if let Ok(v) = val.parse::<f64>() {
                if v.is_finite() {
                    parsed.volume = Some(v.clamp(0.0, 200.0));
                }
            }
        } else if lower == "--volume" {
            if let Some(next) = iter.next() {
                if let Ok(v) = next.parse::<f64>() {
                    if v.is_finite() {
                        parsed.volume = Some(v.clamp(0.0, 200.0));
                    }
                }
            }
        } else if let Some(val) = lower.strip_prefix("--speed=") {
            if let Ok(v) = val.parse::<f64>() {
                if v.is_finite() {
                    parsed.speed = Some(v.clamp(0.25, 4.0));
                }
            }
        } else if lower == "--speed" {
            if let Some(next) = iter.next() {
                if let Ok(v) = next.parse::<f64>() {
                    if v.is_finite() {
                        parsed.speed = Some(v.clamp(0.25, 4.0));
                    }
                }
            }
        } else if !arg.starts_with('-') && !arg.starts_with('/') && parsed.file_path.is_none() {
            parsed.file_path = Some(arg);
        }
    }

    parsed
}

fn apply_cli_playback_overrides(app: &tauri::AppHandle, state: &PlayerState, cli: &ParsedCliArgs) {
    if let Some(start) = cli.start_secs {
        let _ = state.mpv.set_property_string("start", &format!("{start:.3}"));
    }
    if let Some(vol) = cli.volume {
        let _ = state.mpv.set_property_string("volume", &format!("{vol:.1}"));
    }
    if let Some(spd) = cli.speed {
        let _ = state.mpv.set_property_string("speed", &format!("{spd:.3}"));
    }
    if cli.fullscreen {
        if let Some(window) = app.get_webview_window("main") {
            let _ = window.set_fullscreen(true);
        }
    }
}

/// Handles `--register-context-menu` / `--unregister-context-menu` early exits.
/// Returns true when a flag matched and the process should exit.
pub fn run_context_menu_cli_command(raw_args: &[String]) -> bool {
    use crate::system_integration;
    if raw_args.iter().any(|a| a == "--register-context-menu") {
        match system_integration::register_explorer_context_menu(None) {
            Ok(logs) => {
                for log in logs {
                    println!("{}", log);
                }
            }
            Err(e) => eprintln!("[ERROR] {}", e),
        }
        return true;
    }
    if raw_args.iter().any(|a| a == "--unregister-context-menu") {
        match system_integration::unregister_explorer_context_menu(None) {
            Ok(logs) => {
                for log in logs {
                    println!("{}", log);
                }
            }
            Err(e) => eprintln!("[ERROR] {}", e),
        }
        return true;
    }
    false
}

/// Forwards secondary launches to the running instance (single-instance mode).
pub fn handle_secondary_instance(
    app: &tauri::AppHandle,
    args: Vec<String>,
    _cwd: String,
) {
    use tauri::Emitter;
    use tauri::Manager;
    let cli = parse_cli_args(args);
    if let Some(ref path) = cli.file_path {
        if cli.open_mediainfo {
            let app = app.clone();
            let path = path.clone();
            tauri::async_runtime::spawn(async move {
                let _ = mediainfo::open_or_update_mediainfo_window(&app, &path);
            });
        } else {
            let state = app.state::<PlayerState>();
            apply_cli_playback_overrides(app, &state, &cli);
            let _ = app.emit("open-file-cli", path);
            if let Some(window) = app.get_webview_window("main") {
                let _ = window.show();
                let _ = window.unminimize();
                let _ = window.set_focus();
                app_icon::apply_app_icon_to_window(&window, app_icon::get_saved_app_icon_variant());
            }
        }
    } else {
        // Secondary launch without a file: show and focus the main window
        if let Some(window) = app.get_webview_window("main") {
            let _ = window.show();
            let _ = window.unminimize();
            let _ = window.set_focus();
            app_icon::apply_app_icon_to_window(&window, app_icon::get_saved_app_icon_variant());
        }
    }
}

/// Routes startup after window setup: analytics launch ping, Liquid Glass
/// prewarm, standalone MediaInfo, CLI file, post-update resume, or idle.
pub fn dispatch_cli_after_setup(
    app: &tauri::AppHandle,
    resume_exe_dir: &std::path::Path,
    initial_glass_theme: bool,
) -> Result<(), std::io::Error> {
    let cli = crate::startup_profiler::measure("cli_parse_second", || {
        parse_cli_args(std::env::args())
    });
    if !cli.open_mediainfo {
        crate::startup_profiler::measure("analytics_on_launch", || {
            analytics::on_app_launch(initial_glass_theme);
        });
    }
    if initial_glass_theme && !cli.open_mediainfo {
        let state = app.state::<PlayerState>();
        let glass_state = app.state::<liquid_glass::LiquidGlass>();
        crate::startup_profiler::measure("liquid_glass_prewarm", || {
            liquid_glass::prewarm_liquid_glass(&state, &glass_state, true);
        });
    }
    crate::startup_profiler::mark("dispatch_pre_route_done");
    if cli.open_mediainfo {
        crate::startup_profiler::set_launch_mode("mediainfo");
        let target_path = cli.file_path.as_deref().unwrap_or("");
        let app_handle = app.clone();
        if let Err(e) = mediainfo::open_or_update_mediainfo_window(&app_handle, target_path) {
            let msg = format!("Failed to open standalone MediaInfo window: {}", e);
            eprintln!("[L-MPV] {msg}");
            logging::log_error("mediainfo-startup", &msg);
        }
        // Main player window stays hidden in standalone MediaInfo mode
    } else if let Some(ref path) = cli.file_path {
        crate::startup_profiler::set_launch_mode("media");
        let state = app.state::<PlayerState>();
        let app_h = app.clone();
        apply_cli_playback_overrides(app, &state, &cli);
        commands::arm_startup_playback(&state, path)
            .map_err(std::io::Error::other)?;
        let open_res = crate::startup_profiler::measure("dispatch_open_file", || {
            commands::open_file_internal(&state, path, Some(&app_h))
        });
        if let Err(e) = open_res {
            let _ = commands::cancel_startup_playback(&state, true);
            let msg = format!("Failed to open file on startup ({path}): {}", e);
            eprintln!("[L-MPV] {msg}");
            logging::log_error("startup-playback", &msg);
            let window = app.get_webview_window("main").unwrap();
            window.show().ok();
        }
    } else if let Some(resume) = updater::take_update_resume_session(resume_exe_dir) {
        crate::startup_profiler::set_launch_mode("update-resume");
        if std::path::Path::new(&resume.path).is_file() {
            let state = app.state::<PlayerState>();
            let app_h = app.clone();
            if !resume.paused {
                let _ = commands::arm_startup_playback(&state, &resume.path);
            }
            if let Err(e) = commands::open_file_after_update_resume(
                &state,
                &resume.path,
                resume.position,
                resume.paused,
                Some(&app_h),
            ) {
                let _ = commands::cancel_startup_playback(&state, !resume.paused);
                let msg = format!("Failed to restore video after update: {}", e);
                eprintln!("[L-MPV] {msg}");
                logging::log_error("update-resume", &msg);
                let window = app.get_webview_window("main").unwrap();
                window.show().ok();
            } else if resume.paused {
                let window = app.get_webview_window("main").unwrap();
                window.show().ok();
            }
        } else {
            let window = app.get_webview_window("main").unwrap();
            window.show().ok();
        }
    } else {
        crate::startup_profiler::set_launch_mode("empty");
        // Launch without a file: on Windows WebView2 renders while hidden so the frontend
        // shows after the first frame. On Linux WebKitGTK, a hidden transparent window can
        // stall before ticking requestAnimationFrame, so show immediately.
        #[cfg(target_os = "linux")]
        if let Some(window) = app.get_webview_window("main") {
            window.show().ok();
        }
    }
    crate::startup_profiler::mark("dispatch_done");
    Ok(())
}
