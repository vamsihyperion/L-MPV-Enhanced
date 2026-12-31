// Prevents additional console window on Windows in release, DO NOT REMOVE!!
#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

fn main() {
    #[cfg(target_os = "linux")]
    {
        // libmpv strictly requires LC_NUMERIC=C before mpv_create().
        std::env::set_var("LC_NUMERIC", "C");
        // Keep WebKitGTK rendering stable on mixed Mesa/VMware/NVIDIA drivers.
        if std::env::var_os("WEBKIT_DISABLE_DMABUF_RENDERER").is_none() {
            std::env::set_var("WEBKIT_DISABLE_DMABUF_RENDERER", "1");
        }
    }

    l_mpv_lib::run()
}
