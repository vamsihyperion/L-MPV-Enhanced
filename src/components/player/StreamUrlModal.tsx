import React, { useEffect, useRef, useState } from "react";
import { useTranslation } from "../../i18n/LanguageContext";

export interface StreamUrlModalProps {
  open: boolean;
  onClose: () => void;
  onSubmit: (url: string) => void;
}

/**
 * Compact dark URL prompt modal for opening HLS (.m3u8) / HTTP / RTSP / RTMP
 * streams directly from the right-click context menu.
 */
export const StreamUrlModal: React.FC<StreamUrlModalProps> = ({
  open,
  onClose,
  onSubmit,
}) => {
  const { dict } = useTranslation();
  const [url, setUrl] = useState("");
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!open) return;
    setUrl("");
    const timer = window.setTimeout(() => {
      inputRef.current?.focus();
    }, 30);
    return () => window.clearTimeout(timer);
  }, [open]);

  if (!open) return null;

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = url.trim();
    if (!trimmed) return;
    onSubmit(trimmed);
    onClose();
  };

  return (
    <div
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 9999,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        background: "rgba(0, 0, 0, 0.58)",
        backdropFilter: "blur(10px)",
      }}
      onClick={onClose}
    >
      <form
        onSubmit={submit}
        onClick={(e) => e.stopPropagation()}
        style={{
          width: "min(480px, 90vw)",
          padding: 18,
          borderRadius: 16,
          background: "rgba(18, 16, 22, 0.96)",
          border: "1px solid rgba(255, 255, 255, 0.14)",
          boxShadow: "0 20px 56px rgba(0, 0, 0, 0.72)",
          display: "flex",
          flexDirection: "column",
          gap: 12,
        }}
      >
        <div
          style={{
            fontSize: 14,
            fontWeight: 600,
            color: "#f8fafc",
            letterSpacing: "-0.01em",
          }}
        >
          {dict.enhanced.streamModalTitle}
        </div>
        <input
          ref={inputRef}
          type="text"
          value={url}
          onChange={(e) => setUrl(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Escape") onClose();
          }}
          placeholder="https://example.com/playlist.m3u8"
          style={{
            width: "100%",
            padding: "9px 12px",
            borderRadius: 10,
            border: "1px solid rgba(255, 255, 255, 0.18)",
            background: "rgba(255, 255, 255, 0.06)",
            color: "#ffffff",
            fontSize: 13,
            outline: "none",
          }}
        />
        <div style={{ display: "flex", justifyContent: "flex-end", gap: 8 }}>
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
            {dict.enhanced.streamModalCancel}
          </button>
          <button
            type="submit"
            disabled={!url.trim()}
            style={{
              padding: "7px 16px",
              borderRadius: 9,
              border: "1px solid rgba(244, 114, 182, 0.5)",
              background: "rgba(219, 39, 119, 0.35)",
              color: "#ffffff",
              fontSize: 12.5,
              fontWeight: 600,
              cursor: url.trim() ? "pointer" : "not-allowed",
              opacity: url.trim() ? 1 : 0.5,
            }}
          >
            Play Stream
          </button>
        </div>
      </form>
    </div>
  );
};
