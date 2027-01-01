// Prevents additional console window on Windows in release, DO NOT REMOVE!!
#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

fn main() {
    #[cfg(target_os = "linux")]
    {
        // libmpv strictly requires LC_NUMERIC=C before mpv_create().
        std::env::set_var("LC_NUMERIC", "C");
    }

    l_mpv_lib::run()
}
