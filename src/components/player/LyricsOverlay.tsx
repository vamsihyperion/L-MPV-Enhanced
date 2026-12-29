import React, { useEffect, useMemo, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import { usePlayerProgress, usePlayerState } from "../../contexts/PlayerStateContext";

interface LyricLine {
  time_secs: number | null;
  text: string;
}

interface LyricsData {
  source: string;
  synced: boolean;
  lines: LyricLine[];
}

const LYRICS_ENABLED_KEY = "l-mpv-lyrics-enabled";

/**
 * Displays synced (.lrc sidecar) or embedded (Lofty) lyrics in stock-mpv
 * outlined subtitle style over album art / audio playback. Toggle with `L`.
 */
export const LyricsOverlay: React.FC = () => {
  const { mediaInfo, hasMedia } = usePlayerState();
  const { position } = usePlayerProgress();
  const [lyrics, setLyrics] = useState<LyricsData | null>(null);
  const [enabled, setEnabled] = useState<boolean>(() => {
    try {
      return localStorage.getItem(LYRICS_ENABLED_KEY) !== "false";
    } catch {
      return true;
    }
  });

  const mediaPath = mediaInfo?.path || "";
  const isAudioOnly = hasMedia && mediaInfo?.video_track === false;

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.altKey || e.metaKey) return;
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.isContentEditable)
      ) {
        return;
      }
      if (e.key.toLowerCase() === "l" && lyrics) {
        setEnabled((prev) => {
          const next = !prev;
          try {
            localStorage.setItem(LYRICS_ENABLED_KEY, next ? "true" : "false");
          } catch {
            // ignore
          }
          window.dispatchEvent(
            new CustomEvent("show-osd", {
              detail: next ? "Lyrics: ON" : "Lyrics: OFF",
            }),
          );
          return next;
        });
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [lyrics]);

  useEffect(() => {
    let cancelled = false;
    if (!mediaPath || mediaPath.includes("://")) {
      setLyrics(null);
      return;
    }

    invoke<LyricsData | null>("get_audio_lyrics", { path: mediaPath })
      .then((res) => {
        if (!cancelled) setLyrics(res);
      })
      .catch(() => {
        if (!cancelled) setLyrics(null);
      });

    return () => {
      cancelled = true;
    };
  }, [mediaPath]);

  const activeIndex = useMemo(() => {
    if (!lyrics || !lyrics.synced || lyrics.lines.length === 0) return -1;
    let idx = -1;
    for (let i = 0; i < lyrics.lines.length; i++) {
      const ts = lyrics.lines[i].time_secs;
      if (ts !== null && position + 0.15 >= ts) {
        idx = i;
      } else if (ts !== null && position + 0.15 < ts) {
        break;
      }
    }
    return idx;
  }, [lyrics, position]);

  if (!hasMedia || !enabled || !lyrics || lyrics.lines.length === 0) {
    return null;
  }

  // Prefer displaying automatically on audio-only tracks, or whenever synced LRC exists.
  if (!isAudioOnly && !lyrics.synced) {
    return null;
  }

  if (lyrics.synced) {
    if (activeIndex < 0) return null;
    const currLine = lyrics.lines[activeIndex];

    return (
      <div className="lyrics-overlay" aria-live="polite">
        <p className="lyrics-overlay__line lyrics-overlay__line--current">
          {currLine.text}
        </p>
      </div>
    );
  }

  // Unsynced plain lyrics fallback: single opening line only
  return (
    <div className="lyrics-overlay" aria-live="polite">
      <p className="lyrics-overlay__line lyrics-overlay__line--current">
        {lyrics.lines[0].text}
      </p>
    </div>
  );
};
