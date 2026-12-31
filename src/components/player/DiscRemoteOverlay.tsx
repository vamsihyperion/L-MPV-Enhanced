import React, { useEffect, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import { open as openFileDialog } from "@tauri-apps/plugin-dialog";
import { Disc3, X, Repeat, FlipHorizontal2, FlipVertical2, RotateCcw } from "lucide-react";

interface DiscRemoteOverlayProps {
  open: boolean;
  onClose: () => void;
}

const iconBtn: React.CSSProperties = {
  width: 30,
  height: 30,
  padding: 0,
  borderRadius: 8,
  border: "1px solid rgba(255,255,255,0.14)",
  background: "rgba(255,255,255,0.08)",
  color: "#fff",
  fontSize: 12,
  fontWeight: 600,
  cursor: "pointer",
  display: "inline-flex",
  alignItems: "center",
  justifyContent: "center",
};

const pillBtn = (active = false): React.CSSProperties => ({
  padding: "4px 9px",
  borderRadius: 7,
  border: `1px solid ${active ? "var(--accent, #3b82f6)" : "rgba(255,255,255,0.14)"}`,
  background: active ? "var(--accent, #3b82f6)" : "rgba(255,255,255,0.08)",
  color: "#fff",
  fontSize: 11,
  fontWeight: 600,
  cursor: "pointer",
  display: "inline-flex",
  alignItems: "center",
  gap: 4,
});

/**
 * Compact, non-blocking floating remote for DVD-Video, DVD-Audio, Blu-ray HDMV & BD-J menus,
 * plus quick A–B Loop, Audio/Sub Delay, and Flip controls.
 * Positioned top-right so it never covers the center picture or bottom DVD menu row.
 */
export const DiscRemoteOverlay: React.FC<DiscRemoteOverlayProps> = ({ open, onClose }) => {
  const [status, setStatus] = useState("");
  const [audioDelay, setAudioDelay] = useState(0);
  const [subDelay, setSubDelay] = useState(0);
  const [loopA, setLoopA] = useState("no");
  const [loopB, setLoopB] = useState("no");
  const [editions, setEditions] = useState<string[]>([]);
  const [activeEdition, setActiveEdition] = useState(-1);

  const refreshState = () => {
    invoke<{
      audio_delay?: number;
      sub_delay?: number;
      ab_loop_a?: string;
      ab_loop_b?: string;
      edition?: number;
      edition_titles?: string[];
    }>("get_video_menu_state")
      .then((s) => {
        if (s) {
          setAudioDelay(Number(s.audio_delay ?? 0));
          setSubDelay(Number(s.sub_delay ?? 0));
          setLoopA(s.ab_loop_a || "no");
          setLoopB(s.ab_loop_b || "no");
          setEditions(Array.isArray(s.edition_titles) ? s.edition_titles : []);
          setActiveEdition(typeof s.edition === "number" ? s.edition : -1);
        }
      })
      .catch(() => {});
  };

  useEffect(() => {
    if (!open) return;
    refreshState();
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        onClose();
        return;
      }
      if (e.key === "ArrowUp") {
        e.preventDefault();
        e.stopPropagation();
        invoke("send_disc_nav", { action: "up" }).catch(() => {});
      } else if (e.key === "ArrowDown") {
        e.preventDefault();
        e.stopPropagation();
        invoke("send_disc_nav", { action: "down" }).catch(() => {});
      } else if (e.key === "ArrowLeft") {
        e.preventDefault();
        e.stopPropagation();
        invoke("send_disc_nav", { action: "left" }).catch(() => {});
      } else if (e.key === "ArrowRight") {
        e.preventDefault();
        e.stopPropagation();
        invoke("send_disc_nav", { action: "right" }).catch(() => {});
      } else if (e.key === "Enter") {
        e.preventDefault();
        e.stopPropagation();
        invoke("send_disc_nav", { action: "select" }).catch(() => {});
      }
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [open, onClose]);

  if (!open) return null;

  const flash = (msg: string) => {
    setStatus(msg);
    window.setTimeout(() => setStatus(""), 1800);
  };

  const nav = (action: string) => {
    invoke<string>("send_disc_nav", { action })
      .then((res) => flash(res || action))
      .catch((e) => flash(String(e)));
  };

  const openDisc = async (discType: "bluray" | "dvd" | "dvda") => {
    try {
      const selected = await openFileDialog({
        multiple: false,
        title:
          discType === "bluray"
            ? "Open Blu-ray Disc (.iso)"
            : discType === "dvda"
            ? "Open DVD-Audio (.iso)"
            : "Open DVD-Video (.iso)",
        filters: [{ name: "Disc Image (*.iso)", extensions: ["iso"] }],
      });
      if (typeof selected === "string" && selected.trim()) {
        await invoke("open_disc_iso", { path: selected, discType });
        flash(`Opening ${discType.toUpperCase()} menu`);
      }
    } catch (e) {
      flash(String(e));
    }
  };

  const cycleLoop = async () => {
    try {
      const [a, b] = await invoke<[string, string]>("cycle_ab_loop");
      setLoopA(a);
      setLoopB(b);
      flash(a && a !== "no" ? (b && b !== "no" ? `Loop ${a} → ${b}` : `Start ${a}`) : "Loop off");
    } catch (e) {
      flash(String(e));
    }
  };

  const nudgeDelay = async (key: "audio-delay" | "sub-delay", delta: number) => {
    const cur = key === "audio-delay" ? audioDelay : subDelay;
    const next = delta === 0 ? 0 : Math.round((cur + delta) * 100) / 100;
    try {
      await invoke("set_video_property", { key, value: String(next) });
      if (key === "audio-delay") setAudioDelay(next);
      else setSubDelay(next);
      flash(`${key === "audio-delay" ? "Audio" : "Sub"} ${next > 0 ? `+${next.toFixed(2)}` : next.toFixed(2)}s`);
    } catch (e) {
      flash(String(e));
    }
  };

  const flip = (axis: "hflip" | "vflip", label: string) => {
    invoke("toggle_video_flip", { axis })
      .then(() => flash(label))
      .catch((e) => flash(String(e)));
  };

  const loopActive = Boolean(loopA && loopA !== "no");

  return (
    <div
      style={{
        position: "fixed",
        top: 52,
        right: 16,
        zIndex: 9200,
        width: 228,
        padding: 12,
        borderRadius: 14,
        background: "rgba(12, 16, 26, 0.86)",
        backdropFilter: "blur(18px)",
        WebkitBackdropFilter: "blur(18px)",
        border: "1px solid rgba(255,255,255,0.14)",
        boxShadow: "0 14px 36px rgba(0,0,0,0.48)",
        display: "flex",
        flexDirection: "column",
        gap: 10,
        color: "#fff",
        userSelect: "none",
      }}
      onClick={(e) => e.stopPropagation()}
    >
      {/* Header */}
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 12, fontWeight: 700 }}>
          <Disc3 size={14} />
          <span>Disc & Quick Remote</span>
        </div>
        <button type="button" style={{ ...iconBtn, width: 24, height: 24 }} onClick={onClose} title="Close Disc Remote (Esc)" aria-label="Close remote">
          <X size={13} />
        </button>
      </div>

      {/* D-pad */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 5, justifyItems: "center" }}>
        <div />
        <button type="button" style={iconBtn} title="Move up in disc menu (Up Arrow)" onClick={() => nav("up")}>▲</button>
        <div />
        <button type="button" style={iconBtn} title="Move left in disc menu (Left Arrow)" onClick={() => nav("left")}>◄</button>
        <button type="button" style={{ ...iconBtn, background: "var(--accent, #3b82f6)", borderColor: "var(--accent, #3b82f6)" }} title="Select highlighted menu item (Enter)" onClick={() => nav("select")}>OK</button>
        <button type="button" style={iconBtn} title="Move right in disc menu (Right Arrow)" onClick={() => nav("right")}>►</button>
        <div />
        <button type="button" style={iconBtn} title="Move down in disc menu (Down Arrow)" onClick={() => nav("down")}>▼</button>
        <div />
      </div>

      {/* Menu keys */}
      <div style={{ display: "flex", gap: 5, justifyContent: "space-between" }}>
        <button type="button" style={{ ...pillBtn(), flex: 1, justifyContent: "center" }} title="Open the disc's main root menu" onClick={() => nav("menu")}>Menu</button>
        <button type="button" style={{ ...pillBtn(), flex: 1, justifyContent: "center" }} title="Open the disc's title menu" onClick={() => nav("title")}>Title</button>
        <button type="button" style={{ ...pillBtn(), flex: 1, justifyContent: "center" }} title="Go back to the previous menu screen" onClick={() => nav("prev")}>Back</button>
      </div>

      {/* Open Disc */}
      <div style={{ display: "flex", gap: 5, justifyContent: "space-between" }}>
        <button type="button" style={{ ...pillBtn(), flex: 1, justifyContent: "center" }} title="Open a Blu-ray disc image (.iso)" onClick={() => openDisc("bluray")}>BD</button>
        <button type="button" style={{ ...pillBtn(), flex: 1, justifyContent: "center" }} title="Open a DVD-Video disc image (.iso)" onClick={() => openDisc("dvd")}>DVD</button>
        <button type="button" style={{ ...pillBtn(), flex: 1, justifyContent: "center" }} title="Open a DVD-Audio disc image (.iso)" onClick={() => openDisc("dvda")}>DVD-A</button>
      </div>

      {/* 1-click Disc Titles / Editions */}
      {editions.length > 0 && (
        <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", fontSize: 10.5, opacity: 0.78 }}>
            <span>Disc Titles ({editions.length})</span>
            <button type="button" style={{ ...pillBtn(), padding: "1px 6px", fontSize: 10 }} title="Reload the list of titles on this disc" onClick={refreshState}>Refresh</button>
          </div>
          <div style={{ display: "flex", flexDirection: "column", gap: 3, maxHeight: 132, overflowY: "auto" }}>
            {editions.map((label, idx) => (
              <button
                key={`${idx}-${label}`}
                type="button"
                style={{
                  ...pillBtn(activeEdition === idx),
                  justifyContent: "flex-start",
                  textAlign: "left",
                  width: "100%",
                  overflow: "hidden",
                  textOverflow: "ellipsis",
                  whiteSpace: "nowrap",
                }}
                title={label}
                onClick={() => {
                  invoke("set_video_property", { key: "edition", value: String(idx) })
                    .then(() => {
                      setActiveEdition(idx);
                      flash(`Playing: ${label}`);
                    })
                    .catch((e) => flash(String(e)));
                }}
              >
                {label}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Divider */}
      <div style={{ height: 1, background: "rgba(255,255,255,0.1)" }} />

      {/* A-B Loop & Flip */}
      <div style={{ display: "flex", gap: 5, flexWrap: "wrap" }}>
        <button type="button" style={{ ...pillBtn(loopActive), flex: 1, justifyContent: "center" }} title="Click once to set loop start (A), again for end (B), third time to clear" onClick={cycleLoop}>
          <Repeat size={12} /> {loopActive ? (loopB !== "no" ? "Loop On" : "Set B") : "A–B"}
        </button>
        <button type="button" style={pillBtn()} title="Flip video left-to-right (mirror)" onClick={() => flip("hflip", "Flip H")}>
          <FlipHorizontal2 size={12} />
        </button>
        <button type="button" style={pillBtn()} title="Flip video upside down" onClick={() => flip("vflip", "Flip V")}>
          <FlipVertical2 size={12} />
        </button>
      </div>

      {/* Audio & Sub delay */}
      <div style={{ display: "flex", flexDirection: "column", gap: 5 }}>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", fontSize: 11 }}>
          <span style={{ opacity: 0.78 }} title="Shift sound earlier or later to match lip movement">Audio</span>
          <div style={{ display: "flex", alignItems: "center", gap: 4 }}>
            <button type="button" style={{ ...iconBtn, width: 22, height: 22 }} title="Play audio 0.05s earlier" onClick={() => nudgeDelay("audio-delay", -0.05)}>−</button>
            <span style={{ minWidth: 42, textAlign: "center", fontVariantNumeric: "tabular-nums" }} title="Current audio delay">
              {audioDelay > 0 ? `+${audioDelay.toFixed(2)}` : audioDelay.toFixed(2)}s
            </span>
            <button type="button" style={{ ...iconBtn, width: 22, height: 22 }} title="Play audio 0.05s later" onClick={() => nudgeDelay("audio-delay", 0.05)}>+</button>
            <button type="button" style={{ ...iconBtn, width: 22, height: 22 }} title="Reset audio delay to 0.00s" onClick={() => nudgeDelay("audio-delay", 0)}><RotateCcw size={10} /></button>
          </div>
        </div>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", fontSize: 11 }}>
          <span style={{ opacity: 0.78 }} title="Shift subtitles earlier or later to match speech">Subs</span>
          <div style={{ display: "flex", alignItems: "center", gap: 4 }}>
            <button type="button" style={{ ...iconBtn, width: 22, height: 22 }} title="Show subtitles 0.05s earlier" onClick={() => nudgeDelay("sub-delay", -0.05)}>−</button>
            <span style={{ minWidth: 42, textAlign: "center", fontVariantNumeric: "tabular-nums" }} title="Current subtitle delay">
              {subDelay > 0 ? `+${subDelay.toFixed(2)}` : subDelay.toFixed(2)}s
            </span>
            <button type="button" style={{ ...iconBtn, width: 22, height: 22 }} title="Show subtitles 0.05s later" onClick={() => nudgeDelay("sub-delay", 0.05)}>+</button>
            <button type="button" style={{ ...iconBtn, width: 22, height: 22 }} title="Reset subtitle delay to 0.00s" onClick={() => nudgeDelay("sub-delay", 0)}><RotateCcw size={10} /></button>
          </div>
        </div>
      </div>

      {status && (
        <div style={{ fontSize: 10.5, color: "var(--accent, #60a5fa)", textAlign: "center" }}>
          {status}
        </div>
      )}
    </div>
  );
};
