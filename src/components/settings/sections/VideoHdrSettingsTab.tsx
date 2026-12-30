import React, { useCallback, useEffect, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import { open as openFileDialog } from "@tauri-apps/plugin-dialog";
import { MonitorPlay, Cpu, Sparkles, RefreshCw, Wand2, FolderOpen, XCircle, SlidersHorizontal, RotateCcw, Disc3, Volume2, Repeat, FlipHorizontal2, FlipVertical2 } from "lucide-react";

interface ShaderEntry {
  rel_path: string;
  abs_path: string;
  label: string;
  category: string;
}

const ANIME4K_PRESETS: Array<{ label: string; info: string; chain: string[] }> = [
  { label: "Mode A (HQ)", info: "Restore -> Upscale -> Clamp", chain: ["Anime4K_Clamp_Highlights.glsl", "Anime4K_Restore_CNN_VL.glsl", "Anime4K_Upscale_CNN_x2_VL.glsl", "Anime4K_AutoDownscalePre_x2.glsl", "Anime4K_AutoDownscalePre_x4.glsl", "Anime4K_Upscale_CNN_x2_M.glsl"] },
  { label: "Mode B (HQ)", info: "Soft restore -> Upscale", chain: ["Anime4K_Clamp_Highlights.glsl", "Anime4K_Restore_CNN_Soft_VL.glsl", "Anime4K_Upscale_CNN_x2_VL.glsl", "Anime4K_AutoDownscalePre_x2.glsl", "Anime4K_AutoDownscalePre_x4.glsl", "Anime4K_Upscale_CNN_x2_M.glsl"] },
  { label: "Mode C (HQ)", info: "Upscale + Denoise", chain: ["Anime4K_Clamp_Highlights.glsl", "Anime4K_Upscale_Denoise_CNN_x2_VL.glsl", "Anime4K_AutoDownscalePre_x2.glsl", "Anime4K_AutoDownscalePre_x4.glsl", "Anime4K_Upscale_CNN_x2_M.glsl"] },
  { label: "Mode A (Fast)", info: "Fast CNN restore + upscale", chain: ["Anime4K_Clamp_Highlights.glsl", "Anime4K_Restore_CNN_M.glsl", "Anime4K_Upscale_CNN_x2_M.glsl", "Anime4K_AutoDownscalePre_x2.glsl", "Anime4K_AutoDownscalePre_x4.glsl", "Anime4K_Upscale_CNN_x2_S.glsl"] },
  { label: "Mode B (Fast)", info: "Fast soft restore + upscale", chain: ["Anime4K_Clamp_Highlights.glsl", "Anime4K_Restore_CNN_Soft_M.glsl", "Anime4K_Upscale_CNN_x2_M.glsl", "Anime4K_AutoDownscalePre_x2.glsl", "Anime4K_AutoDownscalePre_x4.glsl", "Anime4K_Upscale_CNN_x2_S.glsl"] },
  { label: "Mode C (Fast)", info: "Fast upscale + denoise", chain: ["Anime4K_Clamp_Highlights.glsl", "Anime4K_Upscale_Denoise_CNN_x2_M.glsl", "Anime4K_AutoDownscalePre_x2.glsl", "Anime4K_AutoDownscalePre_x4.glsl", "Anime4K_Upscale_CNN_x2_S.glsl"] },
];

interface GpuAdapterInfo {
  name: string;
  vendor_id: number;
  vendor_name: string;
  dedicated_vram_mb: number;
  is_discrete: boolean;
  is_software: boolean;
}

interface GpuSettingsState {
  mode: string;
  selected_adapter: string;
  active_adapter: string;
  recommended_mode: string;
  adapters: GpuAdapterInfo[];
}

interface VideoMenuState {
  hwdec: string;
  video_sync: string;
  tone_mapping: string;
  hdr_compute_peak: string;
  target_colorspace_hint: string;
  target_trc: string;
  target_peak: string;
  gamut_mapping_mode: string;
  icc_profile_auto: string;
  deband: string;
  deinterlace: string;
  interpolation: string;
  video_aspect_override: string;
  brightness?: number;
  contrast?: number;
  saturation?: number;
  gamma?: number;
  hue?: number;
  sharpen?: number;
  vo?: string;
  display_hdr_supported?: boolean;
  display_hdr_enabled?: boolean;
  audio_exclusive?: string;
  audio_spdif?: string;
  audio_delay?: number;
  sub_delay?: number;
  panscan?: number;
  ab_loop_a?: string;
  ab_loop_b?: string;
  audio_codec_name?: string;
  audio_sample_rate?: number;
  audio_out_format?: string;
  audio_out_sample_rate?: number;
  mpv_version?: string;
}

type EqKey = "brightness" | "contrast" | "gamma" | "saturation" | "hue" | "sharpen";

interface EqControlDef {
  key: EqKey;
  label: string;
  desc: string;
  min: number;
  max: number;
  step: number;
  hotkey?: string;
}

const EQ_CONTROLS: EqControlDef[] = [
  { key: "brightness", label: "Brightness", desc: "Shifts black floor and overall lightness.", min: -100, max: 100, step: 1, hotkey: "3 / 4" },
  { key: "contrast", label: "Contrast", desc: "Expands or softens the gap between darks and highlights.", min: -100, max: 100, step: 1, hotkey: "1 / 2" },
  { key: "gamma", label: "Exposure (Gamma)", desc: "mpv exposure curve — lifts/darkens midtones without clipping.", min: -100, max: 100, step: 1, hotkey: "5 / 6" },
  { key: "saturation", label: "Saturation", desc: "Color intensity (-100 is black & white).", min: -100, max: 100, step: 1, hotkey: "7 / 8" },
  { key: "hue", label: "Hue", desc: "Rotates overall color tint/phase.", min: -100, max: 100, step: 1 },
  { key: "sharpen", label: "Sharpness", desc: "Stock mpv unsharp mask (-2 soft to +2 crisp).", min: -2, max: 2, step: 0.1 },
];

const EQ_PRESETS: Array<{ label: string; values: Record<EqKey, number> }> = [
  { label: "Default", values: { brightness: 0, contrast: 0, gamma: 0, saturation: 0, hue: 0, sharpen: 0 } },
  { label: "Cinema", values: { brightness: -2, contrast: 6, gamma: 4, saturation: -4, hue: 0, sharpen: 0.2 } },
  { label: "Vivid", values: { brightness: 2, contrast: 10, gamma: 3, saturation: 18, hue: 0, sharpen: 0.4 } },
  { label: "Night", values: { brightness: 6, contrast: -6, gamma: 14, saturation: -6, hue: 0, sharpen: 0 } },
];

const stepBtnStyle: React.CSSProperties = {
  background: "rgba(255,255,255,0.08)",
  color: "var(--text, #fff)",
  border: "1px solid rgba(255,255,255,0.14)",
  borderRadius: "6px",
  width: "24px",
  height: "24px",
  padding: 0,
  fontSize: "14px",
  lineHeight: 1,
  cursor: "pointer",
  display: "inline-flex",
  alignItems: "center",
  justifyContent: "center",
};

const cardStyle: React.CSSProperties = {
  background: "rgba(255, 255, 255, 0.035)",
  border: "1px solid var(--border, rgba(255,255,255,0.1))",
  borderRadius: "12px",
  padding: "14px 16px",
  display: "flex",
  flexDirection: "column",
  gap: "12px",
};

const headerStyle: React.CSSProperties = {
  display: "flex",
  alignItems: "center",
  gap: "8px",
  fontSize: "13px",
  fontWeight: 700,
  color: "var(--text, #fff)",
};

const rowStyle: React.CSSProperties = {
  display: "flex",
  alignItems: "center",
  justifyContent: "space-between",
  gap: "12px",
  flexWrap: "wrap",
};

const labelWrapStyle: React.CSSProperties = {
  display: "flex",
  flexDirection: "column",
  gap: "2px",
  minWidth: "180px",
  flex: 1,
};

const titleStyle: React.CSSProperties = {
  fontSize: "12.5px",
  fontWeight: 600,
  color: "var(--text, #fff)",
};

const descStyle: React.CSSProperties = {
  fontSize: "11px",
  color: "var(--text-muted, rgba(255,255,255,0.62))",
  lineHeight: 1.35,
};

const selectStyle: React.CSSProperties = {
  background: "rgba(15, 23, 42, 0.85)",
  color: "var(--text, #fff)",
  border: "1px solid var(--border-pill, rgba(255,255,255,0.16))",
  borderRadius: "8px",
  padding: "6px 10px",
  fontSize: "12px",
  minWidth: "190px",
  cursor: "pointer",
};

const toggleBtnStyle = (active: boolean): React.CSSProperties => ({
  background: active ? "var(--accent, #3b82f6)" : "rgba(255,255,255,0.08)",
  color: active ? "#fff" : "var(--text, #fff)",
  border: `1px solid ${active ? "var(--accent, #3b82f6)" : "rgba(255,255,255,0.14)"}`,
  borderRadius: "8px",
  padding: "6px 14px",
  fontSize: "12px",
  fontWeight: 600,
  cursor: "pointer",
});

/**
 * Unified Video / HDR / GPU tab inside Settings (mirrors the right-click Video
 * controls in a clean, flat layout with plain-language descriptions).
 */
export const VideoHdrSettingsTab: React.FC = () => {
  const [gpuState, setGpuState] = useState<GpuSettingsState | null>(null);
  const [videoState, setVideoState] = useState<VideoMenuState | null>(null);
  const [shaders, setShaders] = useState<ShaderEntry[]>([]);
  const [activeShader, setActiveShader] = useState("");
  const [shaderCategory, setShaderCategory] = useState("All");
  const [needsRestart, setNeedsRestart] = useState(false);
  const [statusMsg, setStatusMsg] = useState("");

  const refresh = useCallback(() => {
    invoke<GpuSettingsState>("get_gpu_settings").then(setGpuState).catch(() => {});
    invoke<VideoMenuState>("get_video_menu_state").then(setVideoState).catch(() => {});
    invoke<ShaderEntry[]>("list_available_shaders")
      .then((list) => setShaders(Array.isArray(list) ? list : []))
      .catch(() => setShaders([]));
    invoke<string>("get_active_shader")
      .then((s) => setActiveShader(s || ""))
      .catch(() => {});
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  const flash = (msg: string) => {
    setStatusMsg(msg);
    window.setTimeout(() => setStatusMsg(""), 2200);
  };

  const applyHdrOption = async (key: string, value: string, label: string) => {
    try {
      await invoke("set_hdr_option", { key, value });
      flash(`Updated: ${label}`);
      refresh();
    } catch (e) {
      flash(`Error: ${String(e)}`);
    }
  };

  const applyAutoMatchDisplay = async () => {
    const hdrOn = Boolean(videoState?.display_hdr_enabled);
    await invoke("set_hdr_option", { key: "target-colorspace-hint", value: hdrOn ? "yes" : "no" }).catch(() => {});
    await invoke("set_hdr_option", { key: "tone-mapping", value: hdrOn ? "auto" : "bt.2390" }).catch(() => {});
    await invoke("set_hdr_option", { key: "hdr-compute-peak", value: "yes" }).catch(() => {});
    await invoke("set_hdr_option", { key: "gamut-mapping-mode", value: "perceptual" }).catch(() => {});
    flash(hdrOn ? "Matched HDR display (native HDR)" : "Matched SDR display (balanced tone mapping)");
    refresh();
  };

  const handleGpuChange = async (mode: string, adapter?: string) => {
    try {
      const res = await invoke<{ needs_restart: boolean }>("set_gpu_mode", {
        mode,
        adapter: adapter ?? "",
      });
      setNeedsRestart(res.needs_restart);
      flash(res.needs_restart ? "GPU saved — restart to apply" : "GPU mode updated");
      refresh();
    } catch (e) {
      flash(`Error: ${String(e)}`);
    }
  };

  const handleDvSafe = async (enabled: boolean) => {
    try {
      await invoke("set_dv_safe_mode", { enabled });
      flash(enabled ? "Dolby Vision Fix enabled (HDR10 layer)" : "Dolby Vision native mode enabled");
      refresh();
    } catch (e) {
      flash(`Error: ${String(e)}`);
    }
  };

  const applyEqValue = async (key: EqKey, raw: number) => {
    const def = EQ_CONTROLS.find((c) => c.key === key)!;
    const clamped = Math.max(def.min, Math.min(def.max, raw));
    const val = def.step < 1 ? Math.round(clamped * 10) / 10 : Math.round(clamped);
    setVideoState((prev) => (prev ? { ...prev, [key]: val } : prev));
    try {
      await invoke("set_video_property", { key, value: String(val) });
    } catch (e) {
      flash(`Error: ${String(e)}`);
    }
  };

  const applyEqPreset = async (label: string, values: Record<EqKey, number>) => {
    setVideoState((prev) => (prev ? { ...prev, ...values } : prev));
    await Promise.all(
      (Object.entries(values) as Array<[EqKey, number]>).map(([key, val]) =>
        invoke("set_video_property", { key, value: String(val) }).catch(() => {})
      )
    );
    flash(`Picture preset: ${label}`);
  };

  const isEqModified = EQ_CONTROLS.some((c) => Math.abs(Number(videoState?.[c.key] ?? 0)) > 0.001);

  const setAudioProp = async (key: string, value: string, label: string) => {
    try {
      await invoke("set_video_property", { key, value });
      flash(label);
      refresh();
    } catch (e) {
      flash(`Error: ${String(e)}`);
    }
  };

  const handleOpenDisc = async (discType: "bluray" | "dvd" | "dvda") => {
    try {
      const selected = await openFileDialog({
        multiple: false,
        title:
          discType === "bluray"
            ? "Open Blu-ray Disc Image (.iso)"
            : discType === "dvda"
            ? "Open DVD-Audio Disc Image (.iso)"
            : "Open DVD-Video Disc Image (.iso)",
        filters: [{ name: "Disc Image (*.iso)", extensions: ["iso"] }],
      });
      if (typeof selected === "string" && selected.trim()) {
        await invoke("open_disc_iso", { path: selected, discType });
        flash(`Opening ${discType.toUpperCase()} menu...`);
      }
    } catch (e) {
      flash(`Error: ${String(e)}`);
    }
  };

  const sendDiscNav = async (action: string) => {
    try {
      await invoke("send_disc_nav", { action });
    } catch (e) {
      flash(`Disc menu: ${String(e)}`);
    }
  };

  const handleCycleAbLoop = async () => {
    try {
      const [a, b] = await invoke<[string, string]>("cycle_ab_loop");
      setVideoState((prev) => (prev ? { ...prev, ab_loop_a: a, ab_loop_b: b } : prev));
      flash(a && a !== "no" ? (b && b !== "no" ? `Loop: ${a} → ${b}` : `Loop start: ${a}`) : "A–B Loop cleared");
    } catch (e) {
      flash(`Error: ${String(e)}`);
    }
  };

  const handleFlip = async (axis: "hflip" | "vflip", label: string) => {
    try {
      await invoke("toggle_video_flip", { axis });
      flash(`Toggled ${label}`);
    } catch (e) {
      flash(`Error: ${String(e)}`);
    }
  };

  const stepDelay = async (key: "audio-delay" | "sub-delay", delta: number, label: string) => {
    const cur = key === "audio-delay" ? Number(videoState?.audio_delay ?? 0) : Number(videoState?.sub_delay ?? 0);
    const next = delta === 0 ? 0 : Math.round((cur + delta) * 100) / 100;
    await setAudioProp(key, String(next), `${label}: ${next > 0 ? `+${next.toFixed(2)}` : next.toFixed(2)}s`);
  };

  const detectedLabel = videoState?.display_hdr_enabled
    ? "HDR Display (ON in Windows)"
    : videoState?.display_hdr_supported
    ? "HDR-Capable Monitor (Windows HDR is Off)"
    : "Standard SDR Display";

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "12px", paddingBottom: "12px" }}>
      {/* Picture & Color Adjustments (Stock mpv EQ) */}
      <div style={cardStyle}>
        <div style={{ ...rowStyle, justifyContent: "space-between" }}>
          <div style={headerStyle}>
            <SlidersHorizontal size={15} />
            <span>Picture & Color Adjustments</span>
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: "6px", flexWrap: "wrap" }}>
            {EQ_PRESETS.map((preset) => (
              <button
                key={preset.label}
                type="button"
                style={{ ...toggleBtnStyle(false), padding: "4px 10px", fontSize: "11px" }}
                onClick={() => applyEqPreset(preset.label, preset.values)}
              >
                {preset.label}
              </button>
            ))}
            <button
              type="button"
              style={{
                ...toggleBtnStyle(isEqModified),
                padding: "4px 10px",
                fontSize: "11px",
                opacity: isEqModified ? 1 : 0.55,
                display: "inline-flex",
                alignItems: "center",
                gap: "4px",
              }}
              disabled={!isEqModified}
              onClick={() => applyEqPreset("Default", EQ_PRESETS[0].values)}
            >
              <RotateCcw size={12} />
              Reset All
            </button>
          </div>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
          {EQ_CONTROLS.map((ctrl) => {
            const val = Number(videoState?.[ctrl.key] ?? 0);
            const displayVal = ctrl.step < 1 ? val.toFixed(1) : String(Math.round(val));
            const nonZero = Math.abs(val) > 0.001;
            return (
              <div
                key={ctrl.key}
                style={{
                  display: "grid",
                  gridTemplateColumns: "minmax(160px, 1.15fr) minmax(140px, 1.4fr) auto",
                  alignItems: "center",
                  gap: "10px",
                }}
              >
                <div style={{ display: "flex", flexDirection: "column", gap: "1px", minWidth: 0 }}>
                  <span style={titleStyle}>
                    {ctrl.label}
                    {ctrl.hotkey && (
                      <span style={{ marginLeft: "6px", fontSize: "10px", opacity: 0.55, fontWeight: 500 }}>
                        [{ctrl.hotkey}]
                      </span>
                    )}
                  </span>
                  <span style={descStyle}>{ctrl.desc}</span>
                </div>

                <div style={{ display: "flex", alignItems: "center", gap: "6px", minWidth: 0 }}>
                  <button
                    type="button"
                    style={stepBtnStyle}
                    aria-label={`Decrease ${ctrl.label}`}
                    onClick={() => applyEqValue(ctrl.key, val - ctrl.step)}
                  >
                    −
                  </button>
                  <input
                    type="range"
                    min={ctrl.min}
                    max={ctrl.max}
                    step={ctrl.step}
                    value={val}
                    aria-label={ctrl.label}
                    onChange={(e) => applyEqValue(ctrl.key, Number(e.target.value))}
                    style={{ flex: 1, minWidth: "80px", accentColor: "var(--accent, #3b82f6)", cursor: "pointer" }}
                  />
                  <button
                    type="button"
                    style={stepBtnStyle}
                    aria-label={`Increase ${ctrl.label}`}
                    onClick={() => applyEqValue(ctrl.key, val + ctrl.step)}
                  >
                    +
                  </button>
                </div>

                <div style={{ display: "flex", alignItems: "center", gap: "4px", minWidth: "68px", justifyContent: "flex-end" }}>
                  <span
                    style={{
                      fontSize: "11.5px",
                      fontWeight: 600,
                      fontVariantNumeric: "tabular-nums",
                      color: nonZero ? "var(--accent, #60a5fa)" : "var(--text-muted, rgba(255,255,255,0.65))",
                      minWidth: "36px",
                      textAlign: "right",
                    }}
                  >
                    {val > 0 ? `+${displayVal}` : displayVal}
                  </span>
                  <button
                    type="button"
                    style={{ ...stepBtnStyle, width: "22px", height: "22px", opacity: nonZero ? 1 : 0.3 }}
                    disabled={!nonZero}
                    title={`Reset ${ctrl.label} to 0`}
                    aria-label={`Reset ${ctrl.label}`}
                    onClick={() => applyEqValue(ctrl.key, 0)}
                  >
                    <RotateCcw size={11} />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
        <span style={{ ...descStyle, opacity: 0.72 }}>
          Stock mpv note: Exposure maps to <code>gamma</code> (midtone curve). Hotkeys: 1/2 Contrast · 3/4 Brightness · 5/6 Gamma · 7/8 Saturation.
        </span>
      </div>

      {/* Hi-Res Audio, DoP & Passthrough */}
      <div style={cardStyle}>
        <div style={{ ...rowStyle, justifyContent: "space-between" }}>
          <div style={headerStyle}>
            <Volume2 size={15} />
            <span>Hi-Res Audio, DoP & Passthrough</span>
          </div>
          <span style={{ fontSize: "11px", color: "var(--accent, #60a5fa)", fontWeight: 600 }}>
            In: {videoState?.audio_codec_name ? videoState.audio_codec_name.toUpperCase() : "Ready"}
            {videoState?.audio_sample_rate ? ` · ${(videoState.audio_sample_rate / 1000).toFixed(1)} kHz` : ""}
            {videoState?.audio_out_format || videoState?.audio_out_sample_rate
              ? `  →  Out: ${(videoState.audio_out_format || "PCM").toUpperCase()}${
                  videoState.audio_out_sample_rate
                    ? ` · ${(videoState.audio_out_sample_rate / 1000).toFixed(1)} kHz`
                    : ""
                }`
              : ""}
          </span>
        </div>

        <div style={rowStyle}>
          <div style={labelWrapStyle}>
            <span style={titleStyle}>Exclusive Mode (Bit-Perfect DAC Output)</span>
            <span style={descStyle}>
              Sends audio straight to your DAC without Windows mixing. Required for true DSD-over-PCM (DoP).
            </span>
          </div>
          <button
            type="button"
            style={toggleBtnStyle(videoState?.audio_exclusive === "yes")}
            onClick={() =>
              setAudioProp(
                "audio-exclusive",
                videoState?.audio_exclusive === "yes" ? "no" : "yes",
                videoState?.audio_exclusive === "yes" ? "Exclusive Mode: OFF" : "Exclusive Mode: ON"
              )
            }
          >
            {videoState?.audio_exclusive === "yes" ? "ON" : "OFF"}
          </button>
        </div>

        <div style={rowStyle}>
          <div style={labelWrapStyle}>
            <span style={titleStyle}>Digital Passthrough & DoP</span>
            <span style={descStyle}>
              Send untouched surround audio to an AVR/soundbar, or DSD over PCM (DoP) to a compatible DAC. Choosing DoP turns on Exclusive Mode and sets volume to 100%.
            </span>
          </div>
          <select
            style={selectStyle}
            value={videoState?.audio_spdif || ""}
            onChange={(e) =>
              setAudioProp(
                "audio-spdif",
                e.target.value,
                e.target.value ? `Output: ${e.target.value}` : "Normal audio output"
              )
            }
          >
            <option value="">Off (Normal Output)</option>
            <option value="ac3,eac3">Dolby Digital</option>
            <option value="ac3,eac3,dts">Dolby + DTS</option>
            <option value="ac3,eac3,dts,dts-hd,truehd">All Surround (Atmos / TrueHD / DTS-HD)</option>
            <option value="dsd">DSD over PCM (DoP)</option>
            <option value="ac3,eac3,dts,dts-hd,truehd,dsd">All Surround + DSD (DoP)</option>
          </select>
        </div>
      </div>

      {/* DVD / Blu-ray Interactive Menus */}
      <div style={cardStyle}>
        <div style={{ ...rowStyle, justifyContent: "space-between" }}>
          <div style={headerStyle}>
            <Disc3 size={15} />
            <span>DVD & Blu-ray Interactive Menus</span>
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: "6px", flexWrap: "wrap" }}>
            <button type="button" style={{ ...toggleBtnStyle(false), padding: "4px 10px", fontSize: "11px" }} onClick={() => handleOpenDisc("bluray")}>
              Open Blu-ray (.iso)
            </button>
            <button type="button" style={{ ...toggleBtnStyle(false), padding: "4px 10px", fontSize: "11px" }} onClick={() => handleOpenDisc("dvd")}>
              Open DVD-Video (.iso)
            </button>
            <button type="button" style={{ ...toggleBtnStyle(false), padding: "4px 10px", fontSize: "11px" }} onClick={() => handleOpenDisc("dvda")}>
              Open DVD-Audio (.iso)
            </button>
          </div>
        </div>

        <div style={{ ...rowStyle, justifyContent: "space-between", alignItems: "center" }}>
          <div style={labelWrapStyle}>
            <span style={titleStyle}>Disc Menu Remote</span>
            <span style={descStyle}>
              Navigate interactive DVD-Video, Blu-ray HDMV, and BD-J disc menus directly.
            </span>
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: "6px", flexWrap: "wrap" }}>
            <button type="button" style={stepBtnStyle} title="Up" onClick={() => sendDiscNav("up")}>▲</button>
            <button type="button" style={stepBtnStyle} title="Left" onClick={() => sendDiscNav("left")}>◄</button>
            <button type="button" style={{ ...toggleBtnStyle(true), padding: "4px 10px", fontSize: "11px" }} onClick={() => sendDiscNav("select")}>OK</button>
            <button type="button" style={stepBtnStyle} title="Right" onClick={() => sendDiscNav("right")}>►</button>
            <button type="button" style={stepBtnStyle} title="Down" onClick={() => sendDiscNav("down")}>▼</button>
            <button type="button" style={{ ...toggleBtnStyle(false), padding: "4px 10px", fontSize: "11px" }} onClick={() => sendDiscNav("menu")}>Root Menu</button>
            <button type="button" style={{ ...toggleBtnStyle(false), padding: "4px 10px", fontSize: "11px" }} onClick={() => sendDiscNav("title")}>Title Menu</button>
            <button type="button" style={{ ...toggleBtnStyle(false), padding: "4px 10px", fontSize: "11px" }} onClick={() => sendDiscNav("prev")}>Back</button>
          </div>
        </div>
      </div>

      {/* Playback Sync, A-B Loop & Flip */}
      <div style={cardStyle}>
        <div style={headerStyle}>
          <Repeat size={15} />
          <span>Sync, Loop & Flip</span>
        </div>

        <div style={rowStyle}>
          <div style={labelWrapStyle}>
            <span style={titleStyle}>A–B Loop</span>
            <span style={descStyle}>
              {videoState?.ab_loop_a && videoState.ab_loop_a !== "no"
                ? `A: ${videoState.ab_loop_a}  →  B: ${videoState.ab_loop_b && videoState.ab_loop_b !== "no" ? videoState.ab_loop_b : "not set"}`
                : "Click once to mark A, again to mark B, and a third time to clear."}
            </span>
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
            <button type="button" style={toggleBtnStyle(Boolean(videoState?.ab_loop_a && videoState.ab_loop_a !== "no"))} onClick={handleCycleAbLoop}>
              Set / Clear A–B Loop
            </button>
            <button type="button" style={{ ...toggleBtnStyle(false), display: "inline-flex", alignItems: "center", gap: "4px" }} onClick={() => handleFlip("hflip", "Horizontal Flip")}>
              <FlipHorizontal2 size={13} /> Flip H
            </button>
            <button type="button" style={{ ...toggleBtnStyle(false), display: "inline-flex", alignItems: "center", gap: "4px" }} onClick={() => handleFlip("vflip", "Vertical Flip")}>
              <FlipVertical2 size={13} /> Flip V
            </button>
          </div>
        </div>

        <div style={rowStyle}>
          <div style={labelWrapStyle}>
            <span style={titleStyle}>Audio Delay</span>
            <span style={descStyle}>Nudge sound earlier or later if voices are out of sync.</span>
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
            <button type="button" style={stepBtnStyle} onClick={() => stepDelay("audio-delay", -0.05, "Audio Delay")}>−</button>
            <span style={{ fontSize: "12px", minWidth: "54px", textAlign: "center", fontVariantNumeric: "tabular-nums" }}>
              {Number(videoState?.audio_delay ?? 0) > 0 ? `+${Number(videoState?.audio_delay ?? 0).toFixed(2)}s` : `${Number(videoState?.audio_delay ?? 0).toFixed(2)}s`}
            </span>
            <button type="button" style={stepBtnStyle} onClick={() => stepDelay("audio-delay", 0.05, "Audio Delay")}>+</button>
            <button type="button" style={{ ...stepBtnStyle, width: "26px" }} title="Reset Audio Delay" onClick={() => stepDelay("audio-delay", 0, "Audio Delay")}><RotateCcw size={11} /></button>
          </div>
        </div>

        <div style={rowStyle}>
          <div style={labelWrapStyle}>
            <span style={titleStyle}>Subtitle Delay</span>
            <span style={descStyle}>Nudge subtitles earlier or later to match dialogue timing.</span>
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
            <button type="button" style={stepBtnStyle} onClick={() => stepDelay("sub-delay", -0.05, "Subtitle Delay")}>−</button>
            <span style={{ fontSize: "12px", minWidth: "54px", textAlign: "center", fontVariantNumeric: "tabular-nums" }}>
              {Number(videoState?.sub_delay ?? 0) > 0 ? `+${Number(videoState?.sub_delay ?? 0).toFixed(2)}s` : `${Number(videoState?.sub_delay ?? 0).toFixed(2)}s`}
            </span>
            <button type="button" style={stepBtnStyle} onClick={() => stepDelay("sub-delay", 0.05, "Subtitle Delay")}>+</button>
            <button type="button" style={{ ...stepBtnStyle, width: "26px" }} title="Reset Subtitle Delay" onClick={() => stepDelay("sub-delay", 0, "Subtitle Delay")}><RotateCcw size={11} /></button>
          </div>
        </div>
      </div>

      {/* Display & HDR */}
      <div style={cardStyle}>
        <div style={{ ...rowStyle, justifyContent: "space-between" }}>
          <div style={headerStyle}>
            <Sparkles size={15} />
            <span>HDR & Dolby Vision Color</span>
          </div>
          <span style={{ fontSize: "11px", color: "var(--accent, #60a5fa)", fontWeight: 600 }}>
            Detected: {detectedLabel}
          </span>
        </div>

        <div style={rowStyle}>
          <div style={labelWrapStyle}>
            <span style={titleStyle}>Auto-Match Display (Recommended)</span>
            <span style={descStyle}>
              Picks native HDR when your screen is in HDR mode, or rich SDR conversion on standard screens.
            </span>
          </div>
          <button type="button" style={toggleBtnStyle(true)} onClick={applyAutoMatchDisplay}>
            Apply Auto-Match
          </button>
        </div>

        <div style={rowStyle}>
          <div style={labelWrapStyle}>
            <span style={titleStyle}>Dolby Vision Fix (Use HDR10 Layer)</span>
            <span style={descStyle}>
              Turn ON only if a Dolby Vision video looks washed out, purple/green, or too dark.
            </span>
          </div>
          <button
            type="button"
            style={toggleBtnStyle(videoState?.vo === "gpu")}
            onClick={() => handleDvSafe(videoState?.vo !== "gpu")}
          >
            {videoState?.vo === "gpu" ? "ON" : "OFF"}
          </button>
        </div>

        <div style={rowStyle}>
          <div style={labelWrapStyle}>
            <span style={titleStyle}>Adaptive Brightness (Per Scene)</span>
            <span style={descStyle}>
              Adjusts brightness per scene so dark scenes keep detail and bright highlights stay clear.
            </span>
          </div>
          <button
            type="button"
            style={toggleBtnStyle(videoState?.hdr_compute_peak === "yes")}
            onClick={() =>
              applyHdrOption(
                "hdr-compute-peak",
                videoState?.hdr_compute_peak === "yes" ? "no" : "yes",
                "Adaptive Brightness"
              )
            }
          >
            {videoState?.hdr_compute_peak === "yes" ? "ON" : "OFF"}
          </button>
        </div>

        <div style={rowStyle}>
          <div style={labelWrapStyle}>
            <span style={titleStyle}>Send HDR Directly to Monitor</span>
            <span style={descStyle}>
              Enable only if Windows HDR is turned ON for your monitor. Keep OFF for SDR displays.
            </span>
          </div>
          <button
            type="button"
            style={toggleBtnStyle(videoState?.target_colorspace_hint === "yes")}
            onClick={() =>
              applyHdrOption(
                "target-colorspace-hint",
                videoState?.target_colorspace_hint === "yes" ? "no" : "yes",
                "Send HDR Directly"
              )
            }
          >
            {videoState?.target_colorspace_hint === "yes" ? "ON" : "OFF"}
          </button>
        </div>

        <div style={rowStyle}>
          <div style={labelWrapStyle}>
            <span style={titleStyle}>Highlight Conversion (Tone Mapping)</span>
            <span style={descStyle}>Controls how bright skies, sunlight, and explosions fit your screen.</span>
          </div>
          <select
            style={selectStyle}
            value={videoState?.tone_mapping || "auto"}
            onChange={(e) => applyHdrOption("tone-mapping", e.target.value, e.target.value)}
          >
            <option value="auto">Smart Auto</option>
            <option value="bt.2390">Balanced (Best for SDR)</option>
            <option value="spline">Smooth Highlights</option>
            <option value="hable">Cinematic (Soft Contrast)</option>
            <option value="reinhard">Brighter Midtones</option>
            <option value="clip">No Softening (Raw Clip)</option>
          </select>
        </div>

        <div style={rowStyle}>
          <div style={labelWrapStyle}>
            <span style={titleStyle}>Screen Brightness Curve</span>
            <span style={descStyle}>Matches your monitor or TV gamma/EOTF profile.</span>
          </div>
          <select
            style={selectStyle}
            value={videoState?.target_trc || "auto"}
            onChange={(e) => applyHdrOption("target-trc", e.target.value, e.target.value)}
          >
            <option value="auto">Auto (Recommended)</option>
            <option value="srgb">Standard PC Monitor</option>
            <option value="bt.1886">Dark-Room TV</option>
            <option value="pq">HDR10 Output</option>
            <option value="hlg">Broadcast HDR (HLG)</option>
          </select>
        </div>

        <div style={rowStyle}>
          <div style={labelWrapStyle}>
            <span style={titleStyle}>Screen Brightness Limit</span>
            <span style={descStyle}>Matches your display peak luminance in nits.</span>
          </div>
          <select
            style={selectStyle}
            value={videoState?.target_peak || "auto"}
            onChange={(e) => applyHdrOption("target-peak", e.target.value, e.target.value)}
          >
            <option value="auto">Auto</option>
            <option value="100">Standard SDR (100 nits)</option>
            <option value="203">Bright SDR / Office (203 nits)</option>
            <option value="400">Entry HDR (400 nits)</option>
            <option value="1000">High-End HDR / OLED (1000 nits)</option>
          </select>
        </div>

        <div style={rowStyle}>
          <div style={labelWrapStyle}>
            <span style={titleStyle}>Color Preservation Style</span>
            <span style={descStyle}>How wide-gamut colors map to your screen.</span>
          </div>
          <select
            style={selectStyle}
            value={videoState?.gamut_mapping_mode || "perceptual"}
            onChange={(e) => applyHdrOption("gamut-mapping-mode", e.target.value, e.target.value)}
          >
            <option value="perceptual">Natural Colors (Recommended)</option>
            <option value="relative">True-to-Source</option>
            <option value="saturation">Punchy / Vivid</option>
            <option value="desaturate">Soft / Avoid Clipping</option>
            <option value="clip">Unchanged (Raw)</option>
          </select>
        </div>
      </div>

      {/* GPU & Playback */}
      <div style={cardStyle}>
        <div style={headerStyle}>
          <Cpu size={15} />
          <span>GPU Adapter & Decoding</span>
        </div>

        <div style={rowStyle}>
          <div style={labelWrapStyle}>
            <span style={titleStyle}>GPU Selection</span>
            <span style={descStyle}>
              Active: {gpuState?.active_adapter || "Default"}
            </span>
          </div>
          <select
            style={selectStyle}
            value={gpuState?.mode === "custom" ? `custom:${gpuState.selected_adapter}` : gpuState?.mode || "smart"}
            onChange={(e) => {
              const v = e.target.value;
              if (v.startsWith("custom:")) {
                handleGpuChange("custom", v.slice("custom:".length));
              } else {
                handleGpuChange(v);
              }
            }}
          >
            <option value="smart">Smart Auto (Recommended)</option>
            <option value="igpu">Prefer Integrated GPU (iGPU)</option>
            <option value="dgpu">Prefer Dedicated GPU (dGPU)</option>
            {(gpuState?.adapters || []).map((a) => (
              <option key={a.name} value={`custom:${a.name}`}>
                {a.name} ({a.is_discrete ? "dGPU" : "iGPU"})
              </option>
            ))}
          </select>
        </div>

        {needsRestart && (
          <div style={rowStyle}>
            <span style={descStyle}>Restart player to apply the new GPU adapter.</span>
            <button
              type="button"
              style={toggleBtnStyle(true)}
              onClick={() => invoke("restart_player_with_current_file").catch(() => {})}
            >
              <RefreshCw size={13} style={{ marginRight: 6, verticalAlign: "middle" }} />
              Restart Now
            </button>
          </div>
        )}

        <div style={rowStyle}>
          <div style={labelWrapStyle}>
            <span style={titleStyle}>Hardware Decoder</span>
            <span style={descStyle}>Use Software if a video stutters or shows green artifacts.</span>
          </div>
          <select
            style={selectStyle}
            value={videoState?.hwdec || "auto-safe"}
            onChange={async (e) => {
              await invoke("set_hwdec_mode_setting", { mode: e.target.value }).catch(() => {});
              flash(`Decoder: ${e.target.value}`);
              refresh();
            }}
          >
            <option value="auto-safe">Auto-Safe (Recommended)</option>
            <option value="auto-copy">Auto-Copy</option>
            <option value="d3d11va">D3D11VA</option>
            <option value="d3d11va-copy">D3D11VA Copy</option>
            <option value="nvdec">NVDEC (NVIDIA)</option>
            <option value="nvdec-copy">NVDEC Copy</option>
            <option value="d3d12va-copy">D3D12VA Copy</option>
            <option value="no">Software (CPU)</option>
          </select>
        </div>

        <div style={rowStyle}>
          <div style={labelWrapStyle}>
            <span style={titleStyle}>Frame Sync Mode</span>
            <span style={descStyle}>Display Resample gives the smoothest motion on high-refresh monitors.</span>
          </div>
          <select
            style={selectStyle}
            value={videoState?.video_sync || "audio"}
            onChange={async (e) => {
              await invoke("set_video_sync_mode", { mode: e.target.value }).catch(() => {});
              flash(`Sync: ${e.target.value}`);
              refresh();
            }}
          >
            <option value="audio">Audio Clock (Default)</option>
            <option value="display-resample">Display Resample (Smooth)</option>
            <option value="display-tempo">Display Tempo</option>
            <option value="desync">Desync</option>
          </select>
        </div>

        <div style={{ ...rowStyle, justifyContent: "space-between", fontSize: "11px", color: "var(--text-muted, rgba(255,255,255,0.55))" }}>
          <span style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
            <MonitorPlay size={13} />
            Changes apply live (except GPU adapter switch).
          </span>
          {statusMsg && <span style={{ color: "var(--accent, #60a5fa)", fontWeight: 600 }}>{statusMsg}</span>}
        </div>
      </div>

      {/* Shaders & Video Filters */}
      <div style={cardStyle}>
        <div style={{ ...rowStyle, justifyContent: "space-between" }}>
          <div style={headerStyle}>
            <Wand2 size={15} />
            <span>GLSL Shaders & Video Filters ({shaders.length})</span>
          </div>
          <div style={{ display: "inline-flex", gap: "8px", flexWrap: "wrap" }}>
            <button
              type="button"
              style={toggleBtnStyle(!activeShader)}
              onClick={async () => {
                try {
                  await invoke("set_glsl_shader", { path: "" });
                  window.dispatchEvent(new Event("l-mpv-shader-changed"));
                  flash("Shaders disabled");
                  refresh();
                } catch (e) {
                  flash(`Error: ${String(e)}`);
                }
              }}
            >
              <XCircle size={13} style={{ marginRight: 5, verticalAlign: "middle" }} />
              Disable All
            </button>
            <button
              type="button"
              style={toggleBtnStyle(false)}
              onClick={async () => {
                try {
                  const selected = await openFileDialog({
                    multiple: true,
                    filters: [{ name: "GLSL Shaders", extensions: ["glsl", "hook", "gl"] }],
                  });
                  if (!selected) return;
                  const paths = Array.isArray(selected) ? selected : [selected];
                  if (paths.length === 0) return;
                  await invoke("import_shader_files", { paths });
                  window.dispatchEvent(new Event("l-mpv-shader-changed"));
                  flash(`Imported ${paths.length} shader${paths.length === 1 ? "" : "s"}`);
                  refresh();
                } catch (e) {
                  flash(`Import error: ${String(e)}`);
                }
              }}
            >
              <FolderOpen size={13} style={{ marginRight: 5, verticalAlign: "middle" }} />
              Import Shaders...
            </button>
          </div>
        </div>

        {/* Anime4K multi-shader presets */}
        <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
          <span style={descStyle}>Anime4K Multi-Shader Presets</span>
          <div style={{ display: "flex", flexWrap: "wrap", gap: "6px" }}>
            {ANIME4K_PRESETS.map((preset) => (
              <button
                key={preset.label}
                type="button"
                title={preset.info}
                style={{ ...toggleBtnStyle(false), padding: "5px 10px", fontSize: "11.5px" }}
                onClick={async () => {
                  try {
                    await invoke("set_glsl_shader_chain", { relPaths: preset.chain });
                    window.dispatchEvent(new Event("l-mpv-shader-changed"));
                    flash(`Applied Anime4K ${preset.label}`);
                    refresh();
                  } catch (e) {
                    flash(`Error: ${String(e)}`);
                  }
                }}
              >
                {preset.label}
              </button>
            ))}
          </div>
        </div>

        {/* Dedicated Deinterlace Mode Control */}
        <div style={rowStyle}>
          <div style={labelWrapStyle}>
            <span style={titleStyle}>Deinterlace Mode</span>
            <span style={descStyle}>
              Removes horizontal combing lines on interlaced DVD / TV video (480i / 1080i).
            </span>
          </div>
          <select
            style={selectStyle}
            value={videoState?.deinterlace || "no"}
            onChange={async (e) => {
              const mode = e.target.value;
              try {
                await invoke("set_video_property", { key: "deinterlace", value: mode });
                flash(`Deinterlace: ${mode.toUpperCase()}`);
                refresh();
              } catch (err) {
                flash(`Error: ${String(err)}`);
              }
            }}
          >
            <option value="no">OFF (Progressive)</option>
            <option value="auto">Auto (Detect Interlaced)</option>
            <option value="yes">ON (Force Deinterlace)</option>
          </select>
        </div>

        {/* Quick Video Filters */}
        <div style={{ display: "flex", flexWrap: "wrap", gap: "8px" }}>
          {(
            [
              ["deband", "Deband", videoState?.deband === "yes"],
              ["interpolation", "Interpolation", videoState?.interpolation === "yes"],
              ["icc-profile-auto", "Auto ICC Profile", videoState?.icc_profile_auto === "yes"],
            ] as const
          ).map(([prop, label, on]) => (
            <button
              key={prop}
              type="button"
              style={{ ...toggleBtnStyle(on), padding: "5px 12px", fontSize: "11.5px" }}
              onClick={async () => {
                try {
                  await invoke("set_video_property", {
                    key: prop,
                    value: on ? "no" : "yes",
                  });
                  flash(`${label}: ${on ? "OFF" : "ON"}`);
                  refresh();
                } catch (err) {
                  flash(`Error: ${String(err)}`);
                }
              }}
            >
              {label}: {on ? "ON" : "OFF"}
            </button>
          ))}
        </div>

        {/* Category filter + scrollable shader list */}
        {shaders.length > 0 ? (
          <>
            <div style={{ display: "flex", flexWrap: "wrap", gap: "6px" }}>
              {["All", ...Array.from(new Set(shaders.map((s) => s.category || "Other")))].map((cat) => (
                <button
                  key={cat}
                  type="button"
                  style={{
                    ...toggleBtnStyle(shaderCategory === cat),
                    padding: "4px 10px",
                    fontSize: "11px",
                  }}
                  onClick={() => setShaderCategory(cat)}
                >
                  {cat}
                </button>
              ))}
            </div>
            <div
              style={{
                maxHeight: "220px",
                overflowY: "auto",
                display: "grid",
                gridTemplateColumns: "repeat(auto-fill, minmax(210px, 1fr))",
                gap: "6px",
                paddingRight: "4px",
              }}
            >
              {shaders
                .filter((s) => shaderCategory === "All" || (s.category || "Other") === shaderCategory)
                .map((s) => {
                  const isActive = activeShader === s.abs_path;
                  return (
                    <button
                      key={s.abs_path}
                      type="button"
                      title={s.rel_path}
                      style={{
                        ...toggleBtnStyle(isActive),
                        textAlign: "left",
                        padding: "6px 10px",
                        fontSize: "11.5px",
                        overflow: "hidden",
                        textOverflow: "ellipsis",
                        whiteSpace: "nowrap",
                      }}
                      onClick={async () => {
                        try {
                          await invoke("set_glsl_shader", { path: s.abs_path });
                          window.dispatchEvent(new Event("l-mpv-shader-changed"));
                          flash(`Shader: ${s.label}`);
                          refresh();
                        } catch (err) {
                          flash(`Error: ${String(err)}`);
                        }
                      }}
                    >
                      {s.label}
                    </button>
                  );
                })}
            </div>
          </>
        ) : (
          <span style={descStyle}>
            No shaders found in <code>config/shaders/</code>. Click <strong>Import Shaders...</strong> to add <code>.glsl</code> files.
          </span>
        )}
      </div>
    </div>
  );
};
