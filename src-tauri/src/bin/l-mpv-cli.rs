//! Console CLI launcher for L-MPV Enhanced (`l-mpv-cli.exe`).
//!
//! Prints help/version/errors directly to the terminal (unlike the GUI subsystem
//! `l-mpv.exe`) and forwards validated playback arguments to the sibling `l-mpv.exe`.

use std::env;
use std::path::{Path, PathBuf};
use std::process::{Command, ExitCode};

const VERSION: &str = env!("CARGO_PKG_VERSION");

fn print_help() {
    println!(
        "L-MPV Enhanced CLI v{VERSION}

USAGE:
    l-mpv-cli [OPTIONS] [FILE | URL]

OPTIONS:
    -h, --help                Show this help message and exit
    -v, --version             Show version information and exit
    --mediainfo               Open standalone MediaInfo window for FILE
    -f, --fullscreen, --fs    Start playback in fullscreen mode
    --start <TIME>            Start at offset (seconds, MM:SS, or HH:MM:SS)
    --volume <0-200>          Set initial volume percentage (default: saved)
    --speed <0.25-4.0>        Set initial playback speed multiplier

EXAMPLES:
    l-mpv-cli movie.mkv
    l-mpv-cli --fullscreen --start 01:30 movie.mkv
    l-mpv-cli --volume 80 --speed 1.25 https://youtu.be/VIDEO_ID
    l-mpv-cli --mediainfo movie.mkv"
    );
}

fn is_url_like(value: &str) -> bool {
    let lower = value.to_ascii_lowercase();
    [
        "http://", "https://", "rtsp://", "rtmp://", "rtmps://", "mms://", "dvd://", "bd://",
        "file://", "magnet:", "ytdl://",
    ]
    .iter()
    .any(|prefix| lower.starts_with(prefix))
}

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

fn resolve_target_path(raw: &str) -> String {
    if is_url_like(raw) {
        return raw.to_string();
    }
    let path = Path::new(raw);
    if path.is_absolute() {
        return raw.to_string();
    }
    match env::current_dir() {
        Ok(cwd) => {
            let joined = cwd.join(path);
            joined.to_string_lossy().to_string()
        }
        Err(_) => raw.to_string(),
    }
}

fn find_gui_exe() -> Result<PathBuf, String> {
    let current = env::current_exe().map_err(|e| format!("Failed to locate l-mpv-cli.exe: {e}"))?;
    let dir = current
        .parent()
        .ok_or_else(|| "Failed to determine directory of l-mpv-cli.exe".to_string())?;
    let sibling = dir.join("l-mpv.exe");
    if sibling.is_file() {
        return Ok(sibling);
    }
    Err(format!(
        "Could not find l-mpv.exe next to l-mpv-cli.exe ({}). Place both binaries in the same folder.",
        dir.display()
    ))
}

fn main() -> ExitCode {
    let mut forwarded: Vec<String> = Vec::new();
    let mut target: Option<String> = None;
    let mut iter = env::args().skip(1);

    while let Some(arg) = iter.next() {
        let lower = arg.to_ascii_lowercase();
        match lower.as_str() {
            "-h" | "--help" | "/?" | "/h" => {
                print_help();
                return ExitCode::SUCCESS;
            }
            "-v" | "--version" => {
                println!("L-MPV Enhanced v{VERSION}");
                return ExitCode::SUCCESS;
            }
            "--mediainfo" | "-mediainfo" | "/mediainfo" => {
                forwarded.push("--mediainfo".to_string());
            }
            "-f" | "--fullscreen" | "--fs" => {
                forwarded.push("--fullscreen".to_string());
            }
            "--start" => {
                let Some(val) = iter.next() else {
                    eprintln!("Error: --start requires a value (seconds, MM:SS, or HH:MM:SS).");
                    return ExitCode::from(2);
                };
                if parse_time_secs(&val).is_none() {
                    eprintln!("Error: invalid --start value '{val}'. Use seconds, MM:SS, or HH:MM:SS.");
                    return ExitCode::from(2);
                }
                forwarded.push(format!("--start={val}"));
            }
            "--volume" => {
                let Some(val) = iter.next() else {
                    eprintln!("Error: --volume requires a number (0-200).");
                    return ExitCode::from(2);
                };
                match val.parse::<f64>() {
                    Ok(v) if v.is_finite() && (0.0..=200.0).contains(&v) => {
                        forwarded.push(format!("--volume={v}"));
                    }
                    _ => {
                        eprintln!("Error: invalid --volume value '{val}'. Expected 0-200.");
                        return ExitCode::from(2);
                    }
                }
            }
            "--speed" => {
                let Some(val) = iter.next() else {
                    eprintln!("Error: --speed requires a number (0.25-4.0).");
                    return ExitCode::from(2);
                };
                match val.parse::<f64>() {
                    Ok(v) if v.is_finite() && (0.25..=4.0).contains(&v) => {
                        forwarded.push(format!("--speed={v}"));
                    }
                    _ => {
                        eprintln!("Error: invalid --speed value '{val}'. Expected 0.25-4.0.");
                        return ExitCode::from(2);
                    }
                }
            }
            _ if lower.starts_with("--start=") => {
                let val = &arg["--start=".len()..];
                if parse_time_secs(val).is_none() {
                    eprintln!("Error: invalid --start value '{val}'. Use seconds, MM:SS, or HH:MM:SS.");
                    return ExitCode::from(2);
                }
                forwarded.push(arg);
            }
            _ if lower.starts_with("--volume=") => {
                let val = &arg["--volume=".len()..];
                match val.parse::<f64>() {
                    Ok(v) if v.is_finite() && (0.0..=200.0).contains(&v) => {
                        forwarded.push(format!("--volume={v}"));
                    }
                    _ => {
                        eprintln!("Error: invalid --volume value '{val}'. Expected 0-200.");
                        return ExitCode::from(2);
                    }
                }
            }
            _ if lower.starts_with("--speed=") => {
                let val = &arg["--speed=".len()..];
                match val.parse::<f64>() {
                    Ok(v) if v.is_finite() && (0.25..=4.0).contains(&v) => {
                        forwarded.push(format!("--speed={v}"));
                    }
                    _ => {
                        eprintln!("Error: invalid --speed value '{val}'. Expected 0.25-4.0.");
                        return ExitCode::from(2);
                    }
                }
            }
            _ if arg.starts_with('-') => {
                eprintln!("Error: unknown option '{arg}'. Run 'l-mpv-cli --help' for usage.");
                return ExitCode::from(2);
            }
            _ => {
                if target.is_none() {
                    target = Some(resolve_target_path(&arg));
                } else {
                    eprintln!("Error: unexpected extra argument '{arg}'.");
                    return ExitCode::from(2);
                }
            }
        }
    }

    if let Some(ref t) = target {
        if !is_url_like(t) && !Path::new(t).exists() {
            eprintln!("Warning: file not found locally: {t}");
        }
        forwarded.push(t.clone());
    }

    let gui_exe = match find_gui_exe() {
        Ok(p) => p,
        Err(err) => {
            eprintln!("Error: {err}");
            return ExitCode::from(1);
        }
    };

    match Command::new(&gui_exe).args(&forwarded).spawn() {
        Ok(_) => {
            if let Some(t) = target {
                println!("Launched L-MPV Enhanced: {t}");
            } else {
                println!("Launched L-MPV Enhanced.");
            }
            ExitCode::SUCCESS
        }
        Err(e) => {
            eprintln!("Error: failed to launch {}: {e}", gui_exe.display());
            ExitCode::from(1)
        }
    }
}
