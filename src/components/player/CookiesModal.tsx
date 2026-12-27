import React, { useEffect, useRef, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import { useTranslation } from "../../i18n/LanguageContext";

export interface CookiesModalProps {
  open: boolean;
  pendingUrl?: string;
  onClose: () => void;
  onSaved: (retryUrl?: string) => void;
}

/**
 * Compact dark modal allowing the user to paste Netscape-format cookies.txt
 * for authenticated YouTube / yt-dlp playback. Stored locally in config/cookies.txt.
 */
export const CookiesModal: React.FC<CookiesModalProps> = ({
  open,
  pendingUrl,
  onClose,
  onSaved,
}) => {
  const { dict } = useTranslation();
  const [text, setText] = useState("");
  const [hasSaved, setHasSaved] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const areaRef = useRef<HTMLTextAreaElement | null>(null);

  useEffect(() => {
    if (!open) return;
    setError(null);
    invoke<boolean>("get_ytdl_cookies_status")
      .then((ok) => setHasSaved(Boolean(ok)))
      .catch(() => setHasSaved(false));
    const t = window.setTimeout(() => areaRef.current?.focus(), 30);
    return () => window.clearTimeout(t);
  }, [open]);

  if (!open) return null;

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = text.trim();
    if (!trimmed) return;
    setBusy(true);
    setError(null);
    try {
      await invoke("save_ytdl_cookies", { cookiesText: trimmed });
      setText("");
      setHasSaved(true);
      onSaved(pendingUrl);
      onClose();
    } catch (err) {
      setError(String(err));
    } finally {
      setBusy(false);
    }
  };

  const handleClear = async () => {
    setBusy(true);
    try {
      await invoke("clear_ytdl_cookies");
      setHasSaved(false);
      setText("");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 10000,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        background: "rgba(0, 0, 0, 0.62)",
        backdropFilter: "blur(10px)",
      }}
      onClick={onClose}
    >
      <form
        onSubmit={handleSave}
        onClick={(e) => e.stopPropagation()}
        style={{
          width: "min(560px, 92vw)",
          padding: 18,
          borderRadius: 16,
          background: "rgba(18, 16, 22, 0.96)",
          border: "1px solid rgba(255, 255, 255, 0.14)",
          boxShadow: "0 20px 56px rgba(0, 0, 0, 0.72)",
          display: "flex",
          flexDirection: "column",
          gap: 10,
        }}
      >
        <div style={{ fontSize: 14, fontWeight: 600, color: "#f8fafc" }}>
          {dict.enhanced.cookiesModalTitle}
        </div>
        <div style={{ fontSize: 12, color: "rgba(248,250,252,0.72)", lineHeight: 1.45 }}>
          {pendingUrl
            ? dict.enhanced.cookiesModalHintPending
            : dict.enhanced.cookiesModalHintDefault}
        </div>
        <textarea
          ref={areaRef}
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Escape") onClose();
          }}
          placeholder={"# Netscape HTTP Cookie File\n.youtube.com\tTRUE\t/\tTRUE\t..."}
          rows={8}
          style={{
            width: "100%",
            padding: "9px 12px",
            borderRadius: 10,
            border: "1px solid rgba(255, 255, 255, 0.18)",
            background: "rgba(255, 255, 255, 0.06)",
            color: "#ffffff",
            fontFamily: "var(--font-mono, monospace)",
            fontSize: 12,
            resize: "vertical",
            outline: "none",
          }}
        />
        {error && (
          <div style={{ fontSize: 12, color: "#fca5a5" }}>{error}</div>
        )}
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
          <div>
            {hasSaved && (
              <button
                type="button"
                onClick={handleClear}
                disabled={busy}
                style={{
                  padding: "7px 12px",
                  borderRadius: 9,
                  border: "1px solid rgba(239, 68, 68, 0.35)",
                  background: "rgba(239, 68, 68, 0.14)",
                  color: "#fca5a5",
                  fontSize: 12,
                  cursor: "pointer",
                }}
              >
                {dict.enhanced.cookiesModalClear}
              </button>
            )}
          </div>
          <div style={{ display: "flex", gap: 8 }}>
            <button
              type="button"
              onClick={onClose}
              style={{
                padding: "7px 14px",
                borderRadius: 9,
                border: "1px solid rgba(255, 255, 255, 0.14)",
                background: "rgba(255, 255, 255, 0.06)",
                color: "rgba(248, 250, 252, 0.86)",
                fontSize: 12.5,
                fontWeight: 500,
                cursor: "pointer",
              }}
            >
              {dict.enhanced.cookiesModalCancel}
            </button>
            <button
              type="submit"
              disabled={!text.trim() || busy}
              style={{
                padding: "7px 16px",
                borderRadius: 9,
                border: "none",
                background: text.trim() && !busy ? "#e11d48" : "rgba(225, 29, 72, 0.35)",
                color: "#fff",
                fontSize: 12.5,
                fontWeight: 600,
                cursor: text.trim() && !busy ? "pointer" : "not-allowed",
              }}
            >
              {pendingUrl ? dict.enhanced.cookiesModalSaveRetry : dict.enhanced.cookiesModalSave}
            </button>
          </div>
        </div>
      </form>
    </div>
  );
};
