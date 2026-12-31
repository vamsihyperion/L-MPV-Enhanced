// Prevents additional console window on Windows in release, DO NOT REMOVE!!
#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

fn main() {
    #[cfg(target_os = "linux")]
    {
        // libmpv strictly requires LC_NUMERIC=C before mpv_create().
        std::env::set_var("LC_NUMERIC", "C");
        if std::env::var_os("GDK_BACKEND").is_none() {
            // Force X11/XWayland so libmpv `wid` embedding works cleanly on Wayland.
            std::env::set_var("GDK_BACKEND", "x11");
        }
    }

    l_mpv_lib::run()
}
