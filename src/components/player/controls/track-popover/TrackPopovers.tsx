import React, { useEffect, useRef, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import { MotionSurface } from "../../../motion/MotionSurface";
import { hoverRailHostClass, useHoverRail } from "../../../motion/useHoverRail";
import { HoverRailTrack } from "../../../motion/HoverRailTrack";
import {
  usePlayerState,
  type TrackDownloadState,
  type TrackInfo,
} from "../../../../contexts/PlayerStateContext";
import { useMediaInfoAudioFormats } from "../../../../hooks/useMediaInfoAudioFormats";
import type { ControlBarStyle } from "../../../../theme/controlBarStyle";
import { useTranslation } from "../../../../i18n/LanguageContext";
import { truncateMiddle } from "../../../../utils/textUtils";
import { TrackPopoverHeader } from "./TrackPopoverHeader";
import { TrackRow } from "./TrackRow";
import {
  AudioChannelBadge,
  AudioCodecBadge,
} from "../../../common/AudioBadges";

/**
 * Props interface for the audio and subtitle track selection popover.
 */
export interface TrackPopoversProps {
  /** Currently open popover type. */
  displayedPopover: "audio" | "sub" | null;
  /** Ref to popover root for outside-click handling. */
  popoverRef: React.RefObject<HTMLDivElement | null>;
  /** Ref to active row for auto-scrolling. */
  activeTrackItemRef: React.RefObject<HTMLButtonElement | null>;
  /** Current player style. */
  controlBarStyle: ControlBarStyle;
  /** List of all tracks in the file. */
  tracks: TrackInfo[];
  /** Key of the track currently downloading (`audio-<id>` / `sub-<id>`). */
  downloadingTrackKey: string | null;
  /** Detailed track download state (percentage and completion status). */
  trackDownloadState?: TrackDownloadState | null;
  /** Switch audio track. */
  onSelectAudioTrack: (id: number) => void;
  /** Switch subtitle track (-1 — disable). */
  onSelectSubTrack: (id: number) => void;
  /** Close popover (immediate — skip animation). */
  onClose: (immediate?: boolean) => void;
  /** Download track. */
  onDownloadTrack: (track: TrackInfo) => void;
  /** Cancel active track download. */
  onCancelDownloadTrack?: (trackKey: string) => void;
  /** Disable subtitles. */
  onDisableSubtitles?: () => void;
  /** Open subtitle search modal. */
  onOpenSubtitlesSearch?: () => void;
}

/**
 * Strips the standalone word "Surround" (case-insensitive) from audio track labels
 * and collapses excess whitespace so e.g. "Surround 5.1" displays as "5.1".
 */
function stripSurroundLabel(text: string): string {
  return text
    .replace(/\bsurround\b/gi, "")
    .replace(/\s+/g, " ")
    .replace(/\(\s+/g, "(")
    .replace(/\s+\)/g, ")")
    .trim();
}

function formatLangPrefix(lang?: string | null): string {
  const raw = (lang || "").trim().toLowerCase();
  if (!raw || raw === "und" || raw === "unknown") return "";
  const map: Record<string, string> = {
    eng: "EN", en: "EN",
    tam: "TA", ta: "TA",
    tel: "TE", te: "TE",
    hin: "HI", hi: "HI",
    mal: "ML", ml: "ML",
    kan: "KN", kn: "KN",
    ben: "BN", bn: "BN",
    mar: "MR", mr: "MR",
    pan: "PA", pa: "PA",
    guj: "GU", gu: "GU",
    urd: "UR", ur: "UR",
    jpn: "JA", ja: "JA",
    kor: "KO", ko: "KO",
    zho: "ZH", chi: "ZH", zh: "ZH",
    fra: "FR", fre: "FR", fr: "FR",
    spa: "ES", es: "ES",
    deu: "DE", ger: "DE", de: "DE",
    ita: "IT", it: "IT",
    por: "PT", pt: "PT",
    rus: "RU", ru: "RU",
    ara: "AR", ar: "AR",
    tur: "TR", tr: "TR",
    tha: "TH", th: "TH",
    vie: "VI", vi: "VI",
    ind: "ID", id: "ID",
  };
  return map[raw] || raw.slice(0, 3).toUpperCase();
}

function prependLangPrefix(title: string, lang?: string | null): string {
  const code = formatLangPrefix(lang);
  if (!code) return title;
  const trimmed = title.trim();
  if (!trimmed) return `[${code}]`;
  const upper = trimmed.toUpperCase();
  if (
    upper.startsWith(`[${code}]`) ||
    upper.startsWith(`${code} `) ||
    upper.startsWith(`${code}-`) ||
    upper.startsWith(`${code}:`)
  ) {
    return trimmed;
  }
  return `[${code}] ${trimmed}`;
}

/**
 * Track selection popup popover.
 * Markup is shared across all styles; visual appearance is driven by CSS modifier:
 * "Capsule" — two-island header and a separate list island,
 * "Modern" / "Classic" — single unified window.
 */
export const TrackPopovers: React.FC<TrackPopoversProps> = ({
  displayedPopover,
  popoverRef,
  activeTrackItemRef,
  controlBarStyle,
  tracks,
  downloadingTrackKey,
  trackDownloadState,
  onSelectAudioTrack,
  onSelectSubTrack,
  onClose,
  onDownloadTrack,
  onCancelDownloadTrack,
  onDisableSubtitles,
  onOpenSubtitlesSearch,
}) => {
  const { dict } = useTranslation();
  const { mediaInfo } = usePlayerState();

  const listRef = useRef<HTMLDivElement | null>(null);
  const hoverRail = useHoverRail({
    containerRef: listRef,
    syncKey: `${displayedPopover ?? "none"}:${tracks.length}`,
  });

  const [audioDevices, setAudioDevices] = useState<
    Array<{ name: string; description: string; active: boolean }>
  >([]);
  const [visibleTrackLimit, setVisibleTrackLimit] = useState(10);
  const miAudioFormats = useMediaInfoAudioFormats(mediaInfo?.path);

  useEffect(() => {
    if (displayedPopover === "audio" || displayedPopover === "sub") {
      setVisibleTrackLimit(10);
    }
  }, [displayedPopover, mediaInfo?.path]);

  useEffect(() => {
    if (displayedPopover !== "audio") return;
    let mounted = true;
    invoke<Array<{ name: string; description: string; active: boolean }>>("get_audio_devices")
      .then((list) => {
        if (mounted) setAudioDevices(list);
      })
      .catch(() => {});
    return () => {
      mounted = false;
    };
  }, [displayedPopover]);

  const handleSelectAudioDevice = (deviceName: string) => {
    invoke("set_audio_device", { deviceName })
      .then(() => {
        setAudioDevices((prev) =>
          prev.map((d) => ({ ...d, active: d.name === deviceName })),
        );
        onClose();
      })
      .catch(console.error);
  };

  if (displayedPopover !== "audio" && displayedPopover !== "sub") {
    return null;
  }

  const isAudio = displayedPopover === "audio";
  const kindTracks = tracks.filter((t) => t.type === displayedPopover);
  const isNoSubsActive = !isAudio && !kindTracks.some((t) => t.selected);

  const getFullTitle = (t: TrackInfo): string => {
    const rawTrimmed = t.title?.trim();
    if (rawTrimmed) {
      const clean = isAudio ? stripSurroundLabel(rawTrimmed) || rawTrimmed : rawTrimmed;
      return prependLangPrefix(clean, t.lang);
    }
    const defaultLabel = isAudio
      ? dict.controls.trackLabel(t.id)
      : dict.controls.subtitleLabel(t.id);
    return prependLangPrefix(defaultLabel, t.lang);
  };

  const getLabel = (t: TrackInfo): string => {
    return truncateMiddle(getFullTitle(t), 35);
  };

  /**
   * Close immediately after selecting an audio track; keep subtitles open
   * if desired for quick comparison.
   */
  const select = (id: number): void => {
    if (isAudio) {
      onSelectAudioTrack(id);
      onClose();
    } else {
      onSelectSubTrack(id);
    }
  };

  const rootClass = [
    "track-popover",
    controlBarStyle === "capsule" ? "track-popover--capsule" : "",
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <MotionSurface kind="popover" ref={popoverRef} className={rootClass}>
      <TrackPopoverHeader
        title={isAudio ? dict.controls.audioTracks : dict.controls.subtitles}
        count={kindTracks.length}
        searchLabel={isAudio ? undefined : dict.controls.searchSubtitles}
        onSearch={
          !isAudio && onOpenSubtitlesSearch
            ? () => {
                onClose(true);
                onOpenSubtitlesSearch();
              }
            : undefined
        }
      />

      {!isAudio && (
        <div className="track-popover__disable-sub-card">
          <TrackRow
            label={dict.controls.disableSubtitles}
            isActive={isNoSubsActive}
            onSelect={() => {
              if (onDisableSubtitles) {
                onDisableSubtitles();
              } else {
                select(-1);
              }
            }}
          />
        </div>
      )}

      <div className="scroll-surface track-popover__list-surface">
        <div
          ref={listRef}
          className={hoverRailHostClass("track-popover__list", hoverRail.hoverEnabled)}
          onPointerMove={hoverRail.handlePointerMove}
          onPointerLeave={hoverRail.handlePointerLeave}
          onScroll={hoverRail.handleScroll}
        >
          <HoverRailTrack rail={hoverRail} />
          {isAudio && audioDevices.length > 0 && (
            <>
              <div
                style={{
                  fontSize: "var(--fs-2xs)",
                  fontWeight: "var(--fw-bold)" as unknown as number,
                  textTransform: "uppercase",
                  letterSpacing: "0.06em",
                  opacity: 0.82,
                  padding: "6px 10px 4px",
                }}
              >
                Output Device ({audioDevices.length})
              </div>
              <div
                style={{
                  maxHeight: "200px",
                  overflowY: "auto",
                  scrollbarWidth: "thin",
                  scrollbarColor: "rgba(255, 255, 255, 0.28) transparent",
                  paddingRight: "2px",
                }}
              >
                {audioDevices.map((dev) => (
                  <TrackRow
                    key={dev.name}
                    label={truncateMiddle(dev.description, 32)}
                    fullTitle={dev.description}
                    isActive={dev.active}
                    onSelect={() => handleSelectAudioDevice(dev.name)}
                  />
                ))}
              </div>
              <div
                style={{
                  fontSize: "var(--fs-2xs)",
                  fontWeight: "var(--fw-bold)" as unknown as number,
                  textTransform: "uppercase",
                  letterSpacing: "0.06em",
                  opacity: 0.82,
                  padding: "8px 10px 4px",
                  marginTop: "4px",
                  borderTop: "1px solid rgba(255,255,255,0.08)",
                }}
              >
                Tracks ({kindTracks.length})
              </div>
            </>
          )}
          {isAudio && kindTracks.length === 0 && (
            <div className="track-popover__empty">
              {dict.controls.noAudioTracks}
            </div>
          )}
          {(() => {
            const visibleSlice = kindTracks.length > visibleTrackLimit
              ? [
                  ...kindTracks.filter((tr) => tr.selected),
                  ...kindTracks.filter((tr) => !tr.selected).slice(0, Math.max(0, visibleTrackLimit - (kindTracks.some((tr) => tr.selected) ? 1 : 0))),
                ]
              : kindTracks;
            const remaining = Math.max(0, kindTracks.length - visibleSlice.length);
            return (
              <>
                {visibleSlice.map((t, trackIdx) => {
                  const rowKey = `${t.type}-${t.id}`;
                  const isMatched = trackDownloadState?.trackKey === rowKey;
                  const isDownloading =
                    (isMatched && trackDownloadState?.status === "running") ||
                    downloadingTrackKey === rowKey;
                  const isCompleted =
                    isMatched && trackDownloadState?.status === "completed";
                  const fileName = mediaInfo?.path ? mediaInfo.path.split(/[/\\]/).pop() || "" : "";
                  const useFileHint = isAudio && kindTracks.length <= 1;
                  const miMeta = isAudio ? miAudioFormats[trackIdx] : undefined;
                  const trackHint = isAudio
                    ? [
                        miMeta?.commercialName,
                        miMeta?.format,
                        miMeta?.formatInfo,
                        t.selected ? mediaInfo?.audio_codec_desc : "",
                        t.title,
                        useFileHint ? mediaInfo?.media_title : "",
                        useFileHint ? fileName : "",
                      ]
                        .filter(Boolean)
                        .join(" ")
                    : t.title;

                  return (
                    <TrackRow
                      key={t.id}
                      label={getLabel(t)}
                      fullTitle={getFullTitle(t)}
                      isActive={t.selected}
                      isExternal={Boolean(t.external)}
                      externalTooltip={dict.controls.externalTrackTooltip}
                      badge={
                        isAudio ? (
                          <span
                            style={{
                              display: "inline-flex",
                              alignItems: "center",
                              gap: "4px",
                              marginLeft: "4px",
                              opacity: 0.85,
                              flexShrink: 0,
                            }}
                          >
                            <AudioCodecBadge
                              codec={t.codec}
                              hint={trackHint}
                              channels={t.channels}
                              height={11}
                              fallbackText={false}
                            />
                            <AudioChannelBadge channels={t.channels} hint={trackHint} height={11} withText={false} />
                          </span>
                        ) : undefined
                      }
                      itemRef={t.selected ? activeTrackItemRef : undefined}
                      onSelect={() => select(t.id)}
                      downloadLabel={
                        isAudio
                          ? dict.controls.downloadAudio
                          : dict.controls.downloadSubtitle
                      }
                      cancelLabel={dict.controls.cancelDownload}
                      completedLabel={dict.controls.downloadCompleted}
                      isDownloading={isDownloading}
                      isCompleted={isCompleted}
                      downloadProgress={isMatched ? trackDownloadState?.progress ?? 0 : 0}
                      onDownload={() => onDownloadTrack(t)}
                      onCancelDownload={() => onCancelDownloadTrack?.(rowKey)}
                    />
                  );
                })}
                {remaining > 0 && (
                  <button
                    type="button"
                    onClick={() => setVisibleTrackLimit((n) => n + 15)}
                    style={{
                      width: "calc(100% - 12px)",
                      margin: "6px 6px 2px",
                      padding: "6px 10px",
                      borderRadius: "8px",
                      border: "1px solid rgba(255,255,255,0.12)",
                      background: "rgba(255,255,255,0.06)",
                      color: "var(--accent-text, #93c5fd)",
                      fontSize: "11.5px",
                      fontWeight: 600,
                      cursor: "pointer",
                      textAlign: "center",
                    }}
                  >
                    Show more ({remaining} remaining)
                  </button>
                )}
              </>
            );
          })()}
        </div>
      </div>
    </MotionSurface>
  );
};
