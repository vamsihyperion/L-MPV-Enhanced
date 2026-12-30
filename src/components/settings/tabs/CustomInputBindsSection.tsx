import React, { useEffect, useState } from "react";
import { Plus, Trash2, Download, Upload, Terminal } from "lucide-react";
import { getCustomHotkeys, getKeyDisplay } from "../../../utils/hotkeyUtils";
import { saveTextWithDialog } from "../../../utils/saveDialogExport";

const ACTION_PRESETS: Array<{ label: string; command: string }> = [
  { label: "Audio delay +0.1s", command: "add audio-delay 0.1" },
  { label: "Audio delay -0.1s", command: "add audio-delay -0.1" },
  { label: "Video zoom +0.1", command: "add video-zoom 0.1" },
  { label: "Video zoom -0.1", command: "add video-zoom -0.1" },
  { label: "Subtitle delay +0.1s", command: "add sub-delay 0.1" },
  { label: "Subtitle delay -0.1s", command: "add sub-delay -0.1" },
  { label: "Move subtitle down", command: "add sub-pos 1" },
  { label: "Move subtitle up", command: "add sub-pos -1" },
  { label: "Subtitle scale +0.1", command: "add sub-scale 0.1" },
  { label: "Subtitle scale -0.1", command: "add sub-scale -0.1" },
  { label: "Contrast +2", command: "add contrast 2" },
  { label: "Contrast -2", command: "add contrast -2" },
  { label: "Brightness +2", command: "add brightness 2" },
  { label: "Brightness -2", command: "add brightness -2" },
  { label: "Exposure (Gamma) +2", command: "add gamma 2" },
  { label: "Exposure (Gamma) -2", command: "add gamma -2" },
  { label: "Saturation +2", command: "add saturation 2" },
  { label: "Saturation -2", command: "add saturation -2" },
  { label: "Toggle A–B loop", command: "ab-loop" },
  { label: "Toggle debanding", command: "cycle deband" },
  { label: "Flip horizontal", command: "vf toggle hflip" },
  { label: "Flip vertical", command: "vf toggle vflip" },
  { label: "Reset zoom (0)", command: "set video-zoom 0" },
  { label: "Reset speed (1.0x)", command: "set speed 1" },
];
import {
  CUSTOM_BINDS_EVENT,
  createCustomBindId,
  formatInputConf,
  getCustomInputBinds,
  parseInputConf,
  saveCustomInputBinds,
  type CustomInputBind,
} from "../../../utils/customInputBinds";

function buildKeyCombo(event: KeyboardEvent): string | null {
  if (["Control", "Shift", "Alt", "Meta"].includes(event.key)) return null;
  const parts: string[] = [];
  if (event.ctrlKey) parts.push("Ctrl");
  if (event.altKey) parts.push("Alt");
  if (event.shiftKey) parts.push("Shift");
  parts.push(event.code);
  return parts.join("+");
}

const inputStyle: React.CSSProperties = {
  background: "var(--surface-level-2, rgba(15, 23, 42, 0.7))",
  color: "var(--text-primary, #fff)",
  border: "1px solid var(--border-subtle, rgba(255,255,255,0.14))",
  borderRadius: "var(--radius-control, 8px)",
  padding: "6px 10px",
  fontSize: "12px",
  fontFamily: "monospace",
  minWidth: 0,
};

const btnStyle: React.CSSProperties = {
  display: "inline-flex",
  alignItems: "center",
  gap: "6px",
  padding: "6px 10px",
  fontSize: "12px",
  fontWeight: 600,
  color: "var(--text-primary, #fff)",
  background: "var(--surface-level-3, rgba(255,255,255,0.08))",
  border: "1px solid var(--border-subtle, rgba(255,255,255,0.14))",
  borderRadius: "var(--radius-control, 8px)",
  cursor: "pointer",
};

/**
 * Custom stock-mpv `input.conf`-style command bindings.
 * Users can record any key combo and bind it to any raw mpv command.
 */
export function CustomInputBindsSection() {
  const [binds, setBinds] = useState<CustomInputBind[]>(getCustomInputBinds);
  const [draftKey, setDraftKey] = useState("");
  const [draftCmd, setDraftCmd] = useState("");
  const [draftComment, setDraftComment] = useState("");
  const [recordingId, setRecordingId] = useState<string | null>(null);
  const [status, setStatus] = useState("");

  useEffect(() => {
    const sync = () => setBinds(getCustomInputBinds());
    window.addEventListener(CUSTOM_BINDS_EVENT, sync);
    return () => window.removeEventListener(CUSTOM_BINDS_EVENT, sync);
  }, []);

  useEffect(() => {
    if (!recordingId) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (["Control", "Shift", "Alt", "Meta"].includes(e.key)) return;
      e.preventDefault();
      e.stopPropagation();
      if (e.key === "Escape") {
        setRecordingId(null);
        return;
      }
      const combo = buildKeyCombo(e);
      if (!combo) return;
      if (recordingId === "__draft__") {
        setDraftKey(combo);
      } else {
        const next = binds.map((b) => (b.id === recordingId ? { ...b, key: combo } : b));
        setBinds(next);
        saveCustomInputBinds(next);
      }
      setRecordingId(null);
    };
    window.addEventListener("keydown", onKeyDown, true);
    return () => window.removeEventListener("keydown", onKeyDown, true);
  }, [recordingId, binds]);

  const flash = (msg: string) => {
    setStatus(msg);
    window.setTimeout(() => setStatus(""), 2400);
  };

  const findConflict = (key: string, ignoreId?: string): string | null => {
    if (!key) return null;
    const custom = binds.find((b) => b.id !== ignoreId && b.key.toLowerCase() === key.toLowerCase());
    if (custom) return `Already used by "${custom.comment || custom.command}"`;
    const builtin = getCustomHotkeys();
    for (const [id, codes] of Object.entries(builtin)) {
      if (codes.some((c) => c.toLowerCase() === key.toLowerCase())) {
        return `Already used by built-in action "${id}"`;
      }
    }
    return null;
  };

  const draftConflict = findConflict(draftKey);

  const handleAdd = () => {
    const k = draftKey.trim();
    const c = draftCmd.trim();
    if (!k || !c) {
      flash("Record a key and pick or enter an action.");
      return;
    }
    const conflictMsg = findConflict(k);
    if (conflictMsg) {
      flash(`Key conflict: ${conflictMsg}. Pick another key.`);
      return;
    }
    const next: CustomInputBind[] = [
      ...binds,
      {
        id: createCustomBindId(),
        key: k,
        command: c,
        comment: draftComment.trim() || undefined,
        enabled: true,
      },
    ];
    setBinds(next);
    saveCustomInputBinds(next);
    setDraftKey("");
    setDraftCmd("");
    setDraftComment("");
    flash("Custom binding added");
  };

  const handleUpdate = (id: string, patch: Partial<CustomInputBind>) => {
    const next = binds.map((b) => (b.id === id ? { ...b, ...patch } : b));
    setBinds(next);
    saveCustomInputBinds(next);
  };

  const handleDelete = (id: string) => {
    const next = binds.filter((b) => b.id !== id);
    setBinds(next);
    saveCustomInputBinds(next);
  };

  const handleImport = () => {
    const input = document.createElement("input");
    input.type = "file";
    input.accept = ".conf,.txt";
    input.onchange = async () => {
      const file = input.files?.[0];
      if (!file) return;
      const text = await file.text();
      const parsed = parseInputConf(text);
      if (!parsed.length) {
        flash("No valid bindings found in file.");
        return;
      }
      const next = [...binds, ...parsed];
      setBinds(next);
      saveCustomInputBinds(next);
      flash(`Imported ${parsed.length} bindings`);
    };
    input.click();
  };

  const handleExport = async () => {
    const content = formatInputConf(binds);
    try {
      const saved = await saveTextWithDialog({
        title: "Export mpv input.conf",
        defaultFileName: "input.conf",
        filterName: "mpv input.conf",
        extensions: ["conf", "txt"],
        content,
      });
      if (saved) flash(`Saved: ${saved}`);
    } catch (e) {
      flash(`Export failed: ${String(e)}`);
    }
  };

  return (
    <div
      className="modal__section settings-stack"
      style={{
        marginTop: "var(--space-5, 16px)",
        padding: "14px 16px",
        borderRadius: "var(--radius-md, 12px)",
        background: "rgba(255,255,255,0.03)",
        border: "1px solid var(--border-subtle, rgba(255,255,255,0.1))",
        display: "flex",
        flexDirection: "column",
        gap: "10px",
      }}
    >
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "8px", flexWrap: "wrap" }}>
        <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
          <Terminal size={15} />
          <span style={{ fontSize: "13px", fontWeight: 700 }}>
            Custom mpv Command Bindings (input.conf)
          </span>
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
          <button type="button" style={btnStyle} onClick={handleImport}>
            <Upload size={13} />
            Import
          </button>
          <button type="button" style={btnStyle} onClick={handleExport} disabled={binds.length === 0}>
            <Download size={13} />
            Export
          </button>
        </div>
      </div>

      <span style={{ fontSize: "11px", color: "var(--text-muted, rgba(255,255,255,0.62))" }}>
        Pick an action from the dropdown (or enter any custom command), record a key, and click Add. Conflicts with existing shortcuts are blocked automatically.
      </span>

      {/* Quick Action Preset Dropdown */}
      <div style={{ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
        <select
          style={{ ...inputStyle, flex: 1, minWidth: "220px", fontFamily: "inherit", cursor: "pointer" }}
          value=""
          onChange={(e) => {
            const preset = ACTION_PRESETS.find((p) => p.command === e.target.value);
            if (!preset) return;
            setDraftCmd(preset.command);
            setDraftComment(preset.label);
            flash(`Selected: ${preset.label} — now bind a key`);
          }}
        >
          <option value="">Choose an available action…</option>
          {ACTION_PRESETS.map((p) => (
            <option key={p.command} value={p.command}>
              {p.label}
            </option>
          ))}
        </select>
      </div>

      {draftConflict && (
        <span style={{ fontSize: "11px", color: "var(--danger-text, #f87171)", fontWeight: 600 }}>
          {draftConflict} — choose a different key to avoid conflicts.
        </span>
      )}

      {/* Add row */}
      <div style={{ display: "grid", gridTemplateColumns: "140px 1fr 160px auto", gap: "8px", alignItems: "center" }}>
        <button
          type="button"
          style={{
            ...inputStyle,
            textAlign: "center",
            cursor: "pointer",
            borderColor: recordingId === "__draft__" ? "var(--accent, #3b82f6)" : undefined,
          }}
          onClick={() => setRecordingId(recordingId === "__draft__" ? null : "__draft__")}
        >
          {recordingId === "__draft__" ? "Press key…" : draftKey ? getKeyDisplay(draftKey) : "Click to bind"}
        </button>
        <input
          type="text"
          style={inputStyle}
          placeholder="mpv command (e.g. add gamma 2)"
          value={draftCmd}
          onChange={(e) => setDraftCmd(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") handleAdd();
          }}
        />
        <input
          type="text"
          style={inputStyle}
          placeholder="Label (optional)"
          value={draftComment}
          onChange={(e) => setDraftComment(e.target.value)}
        />
        <button type="button" style={btnStyle} onClick={handleAdd}>
          <Plus size={14} />
          Add
        </button>
      </div>

      {status && (
        <span style={{ fontSize: "11px", color: "var(--accent, #60a5fa)" }}>{status}</span>
      )}

      {binds.length > 0 && (
        <div style={{ display: "flex", flexDirection: "column", gap: "6px", marginTop: "4px" }}>
          {binds.map((b) => (
            <div
              key={b.id}
              style={{
                display: "grid",
                gridTemplateColumns: "24px 130px 1fr 130px 30px",
                gap: "8px",
                alignItems: "center",
                opacity: b.enabled ? 1 : 0.5,
              }}
            >
              <input
                type="checkbox"
                checked={b.enabled}
                onChange={(e) => handleUpdate(b.id, { enabled: e.target.checked })}
              />
              <button
                type="button"
                style={{
                  ...inputStyle,
                  textAlign: "center",
                  cursor: "pointer",
                  borderColor: recordingId === b.id ? "var(--accent, #3b82f6)" : undefined,
                }}
                onClick={() => setRecordingId(recordingId === b.id ? null : b.id)}
              >
                {recordingId === b.id ? "Press key…" : getKeyDisplay(b.key)}
              </button>
              <input
                type="text"
                style={inputStyle}
                value={b.command}
                onChange={(e) => handleUpdate(b.id, { command: e.target.value })}
              />
              <input
                type="text"
                style={inputStyle}
                placeholder="Label"
                value={b.comment || ""}
                onChange={(e) => handleUpdate(b.id, { comment: e.target.value || undefined })}
              />
              <button
                type="button"
                style={{ ...btnStyle, padding: "5px", justifyContent: "center" }}
                title="Delete binding"
                onClick={() => handleDelete(b.id)}
              >
                <Trash2 size={13} />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
