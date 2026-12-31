//! Integration module for the native MediaInfo.dll library.
//!
//! Provides dynamic loading of MediaInfo's C-API via libloading,
//! extracting comprehensive text and JSON reports of all streams and metadata
//! in a media container (video, audio tracks, subtitles, codecs, encoding parameters).

use std::os::raw::c_void;
#[cfg(not(windows))]
use std::os::raw::c_char;
use std::path::{Path, PathBuf};
use std::sync::OnceLock;
use libloading::{Library, Symbol};
use serde::{Deserialize, Serialize};
use tauri::State;
use crate::commands::PlayerState;

/// Result of detailed media file analysis via MediaInfo.
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct DetailedMediaInfo {
    /// Full structured text report (analogous to MediaInfo tab in MPC-HC/BE).
    pub text: String,
    /// Full report in JSON format for programmatic parsing and property tree display.
    pub json: String,
}

static MEDIAINFO_API: OnceLock<Result<MediaInfoApi, String>> = OnceLock::new();
static REPORT_CACHE: OnceLock<std::sync::Mutex<crate::media_report_cache::ReportCache<DetailedMediaInfo>>> = OnceLock::new();

/// Set of dynamically loaded MediaInfo C-API symbols.
///
/// On Windows, `MediaInfo_Open` / `MediaInfo_Inform` / `MediaInfo_Option` take
/// UTF-16 (`*const u16`) strings. On Unix/Linux, `wchar_t` is 32-bit UTF-32, so
/// we bind the ANSI/UTF-8 `MediaInfoA_*` variants taking `*const c_char` and
/// request `CharSet=UTF-8`.
#[cfg(windows)]
struct MediaInfoApi {
    _lib: &'static Library,
    new_fn: Symbol<'static, unsafe extern "C" fn() -> *mut c_void>,
    delete_fn: Symbol<'static, unsafe extern "C" fn(*mut c_void)>,
    open_fn: Symbol<'static, unsafe extern "C" fn(*mut c_void, *const u16) -> usize>,
    close_fn: Symbol<'static, unsafe extern "C" fn(*mut c_void)>,
    inform_fn: Symbol<'static, unsafe extern "C" fn(*mut c_void, usize) -> *const u16>,
    #[allow(dead_code)]
    option_fn: Symbol<'static, unsafe extern "C" fn(*mut c_void, *const u16, *const u16) -> *const u16>,
}

#[cfg(not(windows))]
struct MediaInfoApi {
    _lib: &'static Library,
    new_fn: Symbol<'static, unsafe extern "C" fn() -> *mut c_void>,
    delete_fn: Symbol<'static, unsafe extern "C" fn(*mut c_void)>,
    open_fn: Symbol<'static, unsafe extern "C" fn(*mut c_void, *const c_char) -> usize>,
    close_fn: Symbol<'static, unsafe extern "C" fn(*mut c_void)>,
    inform_fn: Symbol<'static, unsafe extern "C" fn(*mut c_void, usize) -> *const c_char>,
    #[allow(dead_code)]
    option_fn: Symbol<'static, unsafe extern "C" fn(*mut c_void, *const c_char, *const c_char) -> *const c_char>,
}

unsafe impl Send for MediaInfoApi {}
unsafe impl Sync for MediaInfoApi {}

impl MediaInfoApi {
    /// Retrieves the library API singleton (lazily initialized once).
    pub fn get() -> Result<&'static Self, String> {
        MEDIAINFO_API
            .get_or_init(Self::load)
            .as_ref()
            .map_err(|e| e.clone())
    }

    /// Loads mediainfo library and binds required functions.
    fn load() -> Result<Self, String> {
        let dll_path = find_mediainfo_dll()?;

        unsafe {
            let lib = Library::new(&dll_path).map_err(|e| {
                format!(
                    "Не удалось динамически загрузить MediaInfo по пути '{}': {}",
                    dll_path.display(),
                    e
                )
            })?;

            // Extend symbol pointer lifetimes to 'static
            let static_lib: &'static Library = Box::leak(Box::new(lib));

            let new_fn = static_lib
                .get(b"MediaInfo_New\0")
                .map_err(|e| format!("Не найдена функция MediaInfo_New: {e}"))?;
            let delete_fn = static_lib
                .get(b"MediaInfo_Delete\0")
                .map_err(|e| format!("Не найдена функция MediaInfo_Delete: {e}"))?;
            let close_fn = static_lib
                .get(b"MediaInfo_Close\0")
                .map_err(|e| format!("Не найдена функция MediaInfo_Close: {e}"))?;

            #[cfg(windows)]
            let (open_fn, inform_fn, option_fn) = (
                static_lib
                    .get(b"MediaInfo_Open\0")
                    .map_err(|e| format!("Не найдена функция MediaInfo_Open: {e}"))?,
                static_lib
                    .get(b"MediaInfo_Inform\0")
                    .map_err(|e| format!("Не найдена функция MediaInfo_Inform: {e}"))?,
                static_lib
                    .get(b"MediaInfo_Option\0")
                    .map_err(|e| format!("Не найдена функция MediaInfo_Option: {e}"))?,
            );

            #[cfg(not(windows))]
            let (open_fn, inform_fn, option_fn) = (
                static_lib
                    .get(b"MediaInfoA_Open\0")
                    .map_err(|e| format!("Не найдена функция MediaInfoA_Open: {e}"))?,
                static_lib
                    .get(b"MediaInfoA_Inform\0")
                    .map_err(|e| format!("Не найдена функция MediaInfoA_Inform: {e}"))?,
                static_lib
                    .get(b"MediaInfoA_Option\0")
                    .map_err(|e| format!("Не найдена функция MediaInfoA_Option: {e}"))?,
            );

            Ok(Self {
                _lib: static_lib,
                new_fn,
                delete_fn,
                open_fn,
                close_fn,
                inform_fn,
                option_fn,
            })
        }
    }
}

/// Searches for the MediaInfo shared library across standard candidate paths.
#[cfg(windows)]
pub fn find_mediainfo_dll() -> Result<PathBuf, String> {
    let mut candidates = Vec::new();

    // 1. Process executable directory
    if let Ok(exe_path) = std::env::current_exe() {
        if let Some(exe_dir) = exe_path.parent() {
            candidates.push(exe_dir.join("mediainfo.dll"));
            candidates.push(exe_dir.join("resources").join("mediainfo.dll"));
        }
    }

    // 2. Relative working directory paths
    candidates.push(PathBuf::from("mediainfo.dll"));
    candidates.push(PathBuf::from("src-tauri").join("binaries").join("mediainfo.dll"));
    // Legacy path prior to reorganization (src-tauri/mediainfo.dll) — kept for compatibility.
    candidates.push(PathBuf::from("src-tauri").join("mediainfo.dll"));
    candidates.push(PathBuf::from("Portable-L-MPV").join("mediainfo.dll"));

    for candidate in &candidates {
        if candidate.exists() {
            return Ok(candidate.clone());
        }
    }

    let msg = format!(
        "Файл библиотеки mediainfo.dll не найден. Проверенные пути: {:?}",
        candidates
    );
    crate::logging::log_warn("mediainfo", &msg);
    Err(msg)
}

/// Searches for `libmediainfo.so.0` / `libmediainfo.so` on Linux, falling back
/// to bare sonames so `ldconfig` resolves system-installed packages.
#[cfg(not(windows))]
pub fn find_mediainfo_dll() -> Result<PathBuf, String> {
    let mut candidates = Vec::new();

    if let Ok(exe_path) = std::env::current_exe() {
        if let Some(exe_dir) = exe_path.parent() {
            candidates.push(exe_dir.join("libmediainfo.so.0"));
            candidates.push(exe_dir.join("lib").join("libmediainfo.so.0"));
            candidates.push(exe_dir.join("resources").join("libmediainfo.so.0"));
        }
    }

    if let Some(appdir) = std::env::var_os("APPDIR") {
        let usr_lib = PathBuf::from(appdir).join("usr").join("lib");
        candidates.push(usr_lib.join("libmediainfo.so.0"));
        candidates.push(usr_lib.join("libmediainfo.so"));
    }

    for candidate in &candidates {
        if candidate.exists() {
            return Ok(candidate.clone());
        }
    }

    // Probe bare sonames via the dynamic linker (ldconfig / LD_LIBRARY_PATH).
    for soname in ["libmediainfo.so.0", "libmediainfo.so"] {
        if unsafe { Library::new(soname) }.is_ok() {
            return Ok(PathBuf::from(soname));
        }
    }

    let msg = format!(
        "libmediainfo.so.0 / libmediainfo.so not found. Checked paths: {:?} and system library search path",
        candidates
    );
    crate::logging::log_warn("mediainfo", &msg);
    Err(msg)
}

/// Retrieves MediaInfo library version by calling C-API Option("Info_Version").
pub fn get_mediainfo_version() -> Result<String, String> {
    let api = MediaInfoApi::get()?;
    unsafe {
        #[cfg(windows)]
        let ver = {
            let option = to_wide("Info_Version");
            let empty = to_wide("");
            let ptr = (api.option_fn)(std::ptr::null_mut(), option.as_ptr(), empty.as_ptr());
            from_wide_ptr(ptr)
        };
        #[cfg(not(windows))]
        let ver = {
            let option = std::ffi::CString::new("Info_Version").map_err(|e| e.to_string())?;
            let empty = std::ffi::CString::new("").map_err(|e| e.to_string())?;
            let ptr = (api.option_fn)(std::ptr::null_mut(), option.as_ptr(), empty.as_ptr());
            from_cstr_ptr(ptr)
        };
        let trimmed = ver.trim();
        if trimmed.is_empty() {
            crate::logging::log_warn_throttled(
                "mediainfo",
                "MediaInfo version query returned empty",
                300,
            );
            Ok("MediaInfo (версия не определена)".to_string())
        } else {
            Ok(trimmed.to_string())
        }
    }
}

/// Converts a string slice into a null-terminated UTF-16 buffer.
#[cfg(windows)]
fn to_wide(s: &str) -> Vec<u16> {
    s.encode_utf16().chain(std::iter::once(0)).collect()
}

/// Reads a null-terminated UTF-16 string from a native pointer.
#[cfg(windows)]
unsafe fn from_wide_ptr(ptr: *const u16) -> String {
    if ptr.is_null() {
        return String::new();
    }
    let mut len = 0;
    while *ptr.add(len) != 0 {
        len += 1;
    }
    let slice = std::slice::from_raw_parts(ptr, len);
    String::from_utf16_lossy(slice)
}

/// Reads a null-terminated UTF-8/ANSI string from a native pointer (Linux `MediaInfoA_*`).
#[cfg(not(windows))]
unsafe fn from_cstr_ptr(ptr: *const c_char) -> String {
    if ptr.is_null() {
        return String::new();
    }
    std::ffi::CStr::from_ptr(ptr).to_string_lossy().into_owned()
}

/// Performs technical analysis of a media file via MediaInfo.
///
/// Opens the specified file through MediaInfoLib in standard compact mode
/// and extracts a comprehensive text report of all streams and metadata.
pub fn analyze_media_file<P: AsRef<Path>>(path: P) -> Result<DetailedMediaInfo, String> {
    let path_ref = path.as_ref();
    let path_str = path_ref.to_string_lossy();
    let is_network_url = path_str.starts_with("http://")
        || path_str.starts_with("https://")
        || path_str.starts_with("rtmp://")
        || path_str.starts_with("mms://");

    if !is_network_url && !path_ref.exists() {
        return Err(format!(
            "Указанный файл для анализа не существует: {}",
            path_ref.display()
        ));
    }

    let api = MediaInfoApi::get()?;

    unsafe {
        let handle = (api.new_fn)();
        if handle.is_null() {
            return Err("Не удалось инициализировать дескриптор MediaInfo".to_string());
        }

        // Open media file for analysis
        #[cfg(windows)]
        let open_res = {
            let wide_path = to_wide(&path_str);
            (api.open_fn)(handle, wide_path.as_ptr())
        };
        #[cfg(not(windows))]
        let open_res = {
            let charset_opt = c"CharSet";
            let utf8_val = c"UTF-8";
            let _ = (api.option_fn)(handle, charset_opt.as_ptr(), utf8_val.as_ptr());
            let c_path = std::ffi::CString::new(path_str.as_ref())
                .map_err(|e| format!("Invalid path for MediaInfo: {e}"))?;
            (api.open_fn)(handle, c_path.as_ptr())
        };
        if open_res == 0 {
            (api.delete_fn)(handle);
            return Err(format!(
                "Библиотека MediaInfo не смогла открыть файл: {}",
                path_str
            ));
        }

        // Retrieve clean classic text report
        let text_ptr = (api.inform_fn)(handle, 0);
        #[cfg(windows)]
        let text_report = from_wide_ptr(text_ptr);
        #[cfg(not(windows))]
        let text_report = from_cstr_ptr(text_ptr);

        // Close file and release library handle
        (api.close_fn)(handle);
        (api.delete_fn)(handle);

        Ok(DetailedMediaInfo {
            text: text_report,
            json: String::new(),
        })
    }
}

/// Retrieves the full detailed MediaInfo report via MediaInfo.dll.
#[tauri::command]
pub async fn get_detailed_media_info(
    path: Option<String>,
    state: State<'_, PlayerState>,
) -> Result<DetailedMediaInfo, String> {
    let file_path = match path {
        Some(p) if !p.trim().is_empty() => p,
        _ => {
            let current = state.mpv.get_property_string("path").unwrap_or_default();
            if current.trim().is_empty() {
                return Err("Файл не воспроизводится и путь к медиа не указан".to_string());
            }
            current
        }
    };

    tokio::task::spawn_blocking(move || {
        REPORT_CACHE.get_or_init(|| std::sync::Mutex::new(crate::media_report_cache::ReportCache::new()))
            .lock().map_err(|e| e.to_string())?
            .get_or_load(Path::new(&file_path), || analyze_media_file(&file_path))
    })
    .await
    .map_err(|e| format!("Ошибка задачи асинхронного анализа MediaInfo: {e}"))?
}

/// Checks whether the application was launched solely to display MediaInfo.
#[tauri::command]
pub fn is_standalone_mode(state: State<'_, PlayerState>) -> bool {
    state.startup_open_mediainfo.load(std::sync::atomic::Ordering::Relaxed)
}

static STANDALONE_PATH: std::sync::Mutex<Option<String>> = std::sync::Mutex::new(None);

/// Saves the file path for the standalone MediaInfo window.
pub fn set_standalone_target_path(path: &str) {
    if let Ok(mut lock) = STANDALONE_PATH.lock() {
        *lock = Some(path.to_string());
    }
}

/// Retrieves the saved file path for the standalone MediaInfo window.
#[tauri::command]
pub fn get_standalone_mediainfo_path() -> Option<String> {
    STANDALONE_PATH.lock().ok().and_then(|lock| lock.clone())
}

/// Create the window on first use, then retain/reuse it on subsequent opens.
/// Call from setup or an async command, never a synchronous Windows event handler.
pub fn open_or_update_mediainfo_window(app: &tauri::AppHandle, path: &str) -> Result<(), String> {
    use tauri::{Emitter, Manager};
    set_standalone_target_path(path);

    let win = if let Some(win) = app.get_webview_window("mediainfo") {
        win
    } else {
        let config = app
            .config()
            .app
            .windows
            .iter()
            .find(|config| config.label == "mediainfo")
            .ok_or_else(|| "Окно 'mediainfo' не найдено в конфигурации приложения".to_string())?;
        let created = tauri::WebviewWindowBuilder::from_config(app, config)
            .map_err(|e| e.to_string())?
            .build()
            .map_err(|e| e.to_string())?;
        let _ = created.set_always_on_top(true);
        let icon_variant = crate::app_icon::get_saved_app_icon_variant();
        crate::app_icon::apply_app_icon_to_window(&created, icon_variant);
        created
    };
    let _ = win.show();
    let _ = win.unminimize();
    let _ = win.set_focus();
    let _ = win.emit("load-mediainfo-path", path);
    let _ = app.emit("mediainfo-window-opened", ());
    Ok(())
}

static MEDIAINFO_OPEN_LOCK: tokio::sync::Mutex<()> = tokio::sync::Mutex::const_new(());

/// Command to open the standalone MediaInfo window from the player UI.
#[tauri::command]
pub async fn open_mediainfo_window(
    app: tauri::AppHandle,
    path: Option<String>,
    state: State<'_, PlayerState>,
) -> Result<(), String> {
    let _opening = MEDIAINFO_OPEN_LOCK.lock().await;
    let file_path = match path {
        Some(p) if !p.trim().is_empty() => p,
        _ => {
            let current = state.mpv.get_property_string("path").unwrap_or_default();
            if current.trim().is_empty() {
                return Err("Файл не воспроизводится и путь к медиа не указан".to_string());
            }
            current
        }
    };
    open_or_update_mediainfo_window(&app, &file_path)
}

/// Command to toggle (show/hide) the standalone MediaInfo window.
#[tauri::command]
pub async fn toggle_mediainfo_window(
    app: tauri::AppHandle,
    path: Option<String>,
    state: State<'_, PlayerState>,
) -> Result<(), String> {
    let _opening = MEDIAINFO_OPEN_LOCK.lock().await;
    use tauri::{Emitter, Manager};

    let file_path = match path {
        Some(p) if !p.trim().is_empty() => p,
        _ => state.mpv.get_property_string("path").unwrap_or_default(),
    };

    if let Some(win) = app.get_webview_window("mediainfo") {
        if win.is_visible().unwrap_or(false) {
            let _ = win.hide();
            let _ = app.emit("mediainfo-window-closed", ());
            return Ok(());
        }
    }

    if file_path.trim().is_empty() {
        return Err("Файл не воспроизводится и путь к медиафайлу не передан".to_string());
    }

    open_or_update_mediainfo_window(&app, &file_path)
}
