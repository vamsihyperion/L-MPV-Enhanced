import React, { useCallback, useRef } from "react";
import { invoke } from "@tauri-apps/api/core";
import { getCurrentWindow } from "@tauri-apps/api/window";
import {
  Maximize2,
  X,
  Play,
  Pause,
  SkipBack,
  SkipForward,
  Volume2,
  VolumeX,
} from "lucide-react";
import { usePlayerProgress, usePlayerState } from "../../contexts/PlayerStateContext";

interface PipOverlayProps {
  onExitPip: () => void;
}

function formatPipTime(sec: number): string {
  if (!Number.isFinite(sec) || sec < 0) return "0:00";
  const total = Math.floor(sec);
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  const pad = (n: number) => String(n).padStart(2, "0");
  return h > 0 ? `${h}:${pad(m)}:${pad(s)}` : `${m}:${pad(s)}`;
}

/**
 * YouTube-style system-wide Picture-in-Picture (PiP) miniplayer overlay.
 * Drag anywhere on the frame to reposition across monitors; double-click to expand.
 */
export const PipOverlay: React.FC<PipOverlayProps> = ({ onExitPip }) => {
  const { mediaInfo, togglePause, seekTo, setVolume } = usePlayerState();
  const { position, duration } = usePlayerProgress();
  const lastVolumeRef = useRef<number>(mediaInfo?.volume && mediaInfo.volume > 0 ? mediaInfo.volume : 100);

  const isPaused = mediaInfo?.paused ?? false;
  const volume = mediaInfo?.volume ?? 100;
  const isMuted = volume <= 0;
  const progressPct = duration > 0 ? Math.max(0, Math.min(100, (position / duration) * 100)) : 0;

  const title =
    mediaInfo?.media_title ||
    (mediaInfo?.path ? mediaInfo.path.split(/[/\\]/).pop() : "") ||
    "L-MPV Enhanced";

  const handleToggleMute = useCallback(
    (e: React.MouseEvent) => {
      e.stopPropagation();
      if (isMuted) {
        setVolume(lastVolumeRef.current || 100);
      } else {
        lastVolumeRef.current = volume;
        setVolume(0);
      }
    },
    [isMuted, volume, setVolume],
  );

  const handleSeekClick = useCallback(
    (e: React.MouseEvent<HTMLDivElement>) => {
      e.stopPropagation();
      if (duration <= 0) return;
      const rect = e.currentTarget.getBoundingClientRect();
      const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
      seekTo(ratio * duration).catch(() => {});
    },
    [duration, seekTo],
  );

  const handlePrev = useCallback((e: React.MouseEvent) => {
    e.stopPropagation();
    invoke("playlist_prev").catch(() => {});
  }, []);

  const handleNext = useCallback((e: React.MouseEvent) => {
    e.stopPropagation();
    invoke("playlist_next").catch(() => {});
  }, []);

  const handleClose = useCallback(async (e: React.MouseEvent) => {
    e.stopPropagation();
    await invoke("save_current_position").catch(() => {});
    getCurrentWindow().close();
  }, []);

  return (
    <div
      className={`pip-overlay ${isPaused ? "pip-overlay--paused" : ""}`}
      data-tauri-drag-region
      onDoubleClick={(e) => {
        e.stopPropagation();
        onExitPip();
      }}
    >
      <div className="pip-overlay__top" data-tauri-drag-region>
        <button
          type="button"
          className="pip-overlay__btn"
          title="Expand (Alt+P)"
          aria-label="Expand player"
          onClick={(e) => {
            e.stopPropagation();
            onExitPip();
          }}
        >
          <Maximize2 size={14} />
        </button>
        <button
          type="button"
          className="pip-overlay__btn pip-overlay__btn--close"
          title="Close player"
          aria-label="Close player"
          onClick={handleClose}
        >
          <X size={15} />
        </button>
      </div>

      <div className="pip-overlay__bottom">
        <div
          className="pip-overlay__progress"
          onClick={handleSeekClick}
          role="slider"
          aria-label="Seek"
          aria-valuemin={0}
          aria-valuemax={Math.round(duration)}
          aria-valuenow={Math.round(position)}
        >
          <div
            className="pip-overlay__progress-fill"
            style={{ width: `${progressPct}%` }}
          />
        </div>

        <div className="pip-overlay__bar">
          <div className="pip-overlay__meta" data-tauri-drag-region>
            <div className="pip-overlay__title" title={title}>
              {title}
            </div>
            {duration > 0 && (
              <div className="pip-overlay__time">
                {formatPipTime(position)} / {formatPipTime(duration)}
              </div>
            )}
          </div>

          <div className="pip-overlay__controls">
            <button
              type="button"
              className="pip-overlay__btn pip-overlay__btn--ctrl"
              title="Previous"
              aria-label="Previous"
              onClick={handlePrev}
            >
              <SkipBack size={14} />
            </button>
            <button
              type="button"
              className="pip-overlay__btn pip-overlay__btn--ctrl"
              title={isPaused ? "Play" : "Pause"}
              aria-label={isPaused ? "Play" : "Pause"}
              onClick={(e) => {
                e.stopPropagation();
                togglePause().catch(() => {});
              }}
            >
              {isPaused ? <Play size={15} /> : <Pause size={15} />}
            </button>
            <button
              type="button"
              className="pip-overlay__btn pip-overlay__btn--ctrl"
              title="Next"
              aria-label="Next"
              onClick={handleNext}
            >
              <SkipForward size={14} />
            </button>
            <button
              type="button"
              className="pip-overlay__btn pip-overlay__btn--ctrl"
              title={isMuted ? "Unmute" : "Mute"}
              aria-label={isMuted ? "Unmute" : "Mute"}
              onClick={handleToggleMute}
            >
              {isMuted ? <VolumeX size={14} /> : <Volume2 size={14} />}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
