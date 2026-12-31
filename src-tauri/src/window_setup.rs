//! Main window setup: size, icon, mpv HWND binding, aspect-ratio subclass,
//! ambient backlight and SMTC initialization.
//!
//! Moved out of `lib.rs` without behavior changes.

use crate::app_icon;
#[cfg(any(target_os = "windows", target_os = "linux"))]
use crate::commands::PlayerState;
#[cfg(any(target_os = "windows", target_os = "linux"))]
use crate::logging;
#[cfg(target_os = "windows")]
use crate::window_aspect_ratio;
use tauri::Manager;

/// Sizes the window, applies the saved icon, binds the HWND to mpv and
/// initializes ambient blur plus SMTC. Mirrors the former `setup` prefix.
pub fn apply_window_setup(app: &tauri::AppHandle, initial_icon_variant: &'static str) {
    let window = app.get_webview_window("main").unwrap();
    crate::startup_profiler::measure("window_size_and_icon", || {
        let _ = window.set_size(tauri::Size::Logical(tauri::LogicalSize {
            width: 1280.0,
            height: 720.0,
        }));

        // Explicitly set the main window icon before attaching mpv and before showing the window,
        // so Windows Shell receives the HICON without racing with D3D11/WebView2.
        // Disk/PE/registry icon maintenance is deferred to `lmpv-maintenance` after window reveal.
        app_icon::apply_app_icon_to_window(&window, initial_icon_variant);
    });


    #[cfg(target_os = "windows")]
    {
        let hwnd = window.hwnd().unwrap();
        println!("[L-MPV] HWND acquired: {:?}", hwnd);

        // Obtain access to mpv from Tauri State
        let state = app.state::<PlayerState>();

        // Bind HWND to mpv (Window ID)
        let hwnd_value = hwnd.0 as isize;
        crate::startup_profiler::measure("window_wid_and_subclass", || {
            if let Err(e) = state.mpv.set_property_string("wid", &hwnd_value.to_string()) {
                let msg = format!("Failed to bind HWND to mpv: {}", e);
                println!("[L-MPV] {msg}");
                logging::log_error("mpv-init", &msg);
            } else {
                println!("[L-MPV] Successfully bound HWND to mpv: {}", hwnd_value);
                #[cfg(windows)]
                unsafe {
                    use windows::Win32::UI::Shell::DragAcceptFiles;
                    use windows::Win32::Foundation::HWND;
                    // Disable native WM_DROPFILES because libmpv intercepts it and ignores input-drag-and-drop=no
                    // Tauri WebView2 has its own OLE IDropTarget, so Drag & Drop in React will keep working.
                    DragAcceptFiles(HWND(hwnd.0 as _), false);
                }

                // Install Win32 Subclassing for proportional resizing (Aspect Ratio Lock)
                if window_aspect_ratio::install_aspect_ratio_subclass(hwnd_value) {
                    println!("[L-MPV] Win32 aspect ratio scaling subclass installed");
                } else {
                    let msg = "Failed to install aspect ratio scaling subclass".to_string();
                    eprintln!("[L-MPV] {msg}");
                    logging::log_warn("window-aspect", &msg);
                }
            }
        });

        // Apply saved Ambient Light (Blur) settings
        let saved_ambient = state.ambient_controller.get_settings();
        crate::startup_profiler::measure("window_ambient_apply", || {
            if let Err(e) = state.ambient_controller.apply(&saved_ambient) {
                let msg = format!("Failed to initialize Blur: {}", e);
                println!("[L-MPV] {msg}");
                logging::log_warn("ambient-blur", &msg);
            } else {
                println!("[L-MPV] Blur mode initialized: {:?}", saved_ambient.mode);
            }
        });

        // Initialize Windows System Media Transport Controls (SMTC)
        let smtc_handle = app.state::<crate::smtc::SmtcHandle>();
        crate::startup_profiler::measure("window_smtc_init", || {
            match crate::smtc::SmtcService::new(hwnd_value, app.clone()) {
                Ok(smtc) => {
                    if let Ok(mut lock) = smtc_handle.0.lock() {
                        *lock = Some(smtc);
                    }
                }
                Err(err) => {
                    logging::log_error("smtc-init", &format!("Failed to initialize SMTC: {err}"));
                }
            }
        });
    }
    #[cfg(target_os = "linux")]
    {
        use raw_window_handle::{HasWindowHandle, RawWindowHandle};
        let state = app.state::<PlayerState>();
        match window.window_handle() {
            Ok(wh) => {
                let xid_opt: Option<u64> = match wh.as_raw() {
                    RawWindowHandle::Xlib(h) => Some(h.window as u64),
                    RawWindowHandle::Xcb(h) => Some(h.window.get() as u64),
                    _ => None,
                };
                if let Some(xid) = xid_opt {
                    if let Err(e) = state.mpv.set_property_string("wid", &xid.to_string()) {
                        let msg = format!("Failed to bind X11 window ID ({xid}) to mpv: {e}");
                        eprintln!("[L-MPV] {msg}");
                        logging::log_error("mpv-init", &msg);
                    } else {
                        println!("[L-MPV] Successfully bound X11 window ID to mpv: {xid}");
                    }
                } else {
                    logging::log_warn(
                        "mpv-init",
                        "Non-X11 window handle on Linux (use GDK_BACKEND=x11 / XWayland for embedded video)",
                    );
                }
            }
            Err(e) => {
                let msg = format!("Failed to acquire window handle on Linux: {e}");
                eprintln!("[L-MPV] {msg}");
                logging::log_error("mpv-init", &msg);
            }
        }
    }
    crate::startup_profiler::mark("window_setup_done");
}
