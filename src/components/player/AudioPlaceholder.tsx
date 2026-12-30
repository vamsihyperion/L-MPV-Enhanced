import React from "react";
import type { MediaInfo, TrackInfo } from "../../contexts/PlayerStateContext";
import { useMediaInfoAudioFormats } from "../../hooks/useMediaInfoAudioFormats";
import { AudioChannelBadge, AudioCodecBadge } from "../common/AudioBadges";

export interface AudioPlaceholderProps {
  mediaInfo: MediaInfo | null;
  tracks: TrackInfo[];
}

/**
 * Opaque dark audio-only stage rendered when playing a file with no video track
 * or embedded cover art, preventing desktop wallpaper bleed-through.
 */
export const AudioPlaceholder: React.FC<AudioPlaceholderProps> = ({
  mediaInfo,
  tracks,
}) => {
  const miFormats = useMediaInfoAudioFormats(mediaInfo?.path);
  if (!mediaInfo) return null;

  const audioTracks = tracks.filter((t) => t.type === "audio");
  const activeIdx = audioTracks.findIndex((t) => t.selected);
  const activeAudioTrack = activeIdx >= 0 ? audioTracks[activeIdx] : undefined;
  const miMeta = activeIdx >= 0 ? miFormats[activeIdx] : miFormats[0];
  const fileName = mediaInfo.path
    ? mediaInfo.path.split(/[/\\]/).pop() || mediaInfo.path
    : "Audio Track";
  const displayTitle = fileName.replace(/\.[^.]+$/, "");
  const codec = mediaInfo.audio_codec?.trim() || activeAudioTrack?.codec?.trim() || "";
  const channels =
    mediaInfo.audio_channels?.trim() || activeAudioTrack?.channels?.trim() || "";
  const useFileHint = audioTracks.length <= 1;
  const hint = [
    miMeta?.commercialName,
    miMeta?.format,
    miMeta?.formatInfo,
    mediaInfo.audio_codec_desc,
    activeAudioTrack?.title,
    useFileHint ? mediaInfo.media_title : "",
    useFileHint ? fileName : "",
  ]
    .filter(Boolean)
    .join(" ");
  const sampleRate =
    typeof mediaInfo.audio_sample_rate === "number" && mediaInfo.audio_sample_rate > 0
      ? `${(mediaInfo.audio_sample_rate / 1000).toFixed(
          mediaInfo.audio_sample_rate % 1000 === 0 ? 0 : 1
        )} kHz`
      : "";
  const bitrate =
    typeof mediaInfo.audio_bitrate === "number" && mediaInfo.audio_bitrate > 0
      ? `${Math.round(mediaInfo.audio_bitrate / 1000).toLocaleString()} kbps`
      : "";
  const metaLine = [sampleRate, bitrate, mediaInfo.audio_format?.trim() || ""]
    .filter(Boolean)
    .join(" · ");

  return (
    <div
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 1,
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        gap: 18,
        padding: "64px 24px 110px",
        background:
          "radial-gradient(circle at 50% 42%, rgba(30, 35, 52, 0.98) 0%, rgba(10, 12, 18, 0.99) 55%, #06070a 100%)",
        pointerEvents: "none",
        userSelect: "none",
      }}
    >
      {/* Subtle vinyl disc emblem */}
      <div
        style={{
          width: 148,
          height: 148,
          borderRadius: "50%",
          background:
            "radial-gradient(circle, rgba(255,255,255,0.06) 0%, rgba(18,20,28,1) 34%, rgba(8,9,13,1) 100%)",
          border: "1px solid rgba(255,255,255,0.12)",
          boxShadow: "0 18px 48px rgba(0,0,0,0.65), inset 0 0 28px rgba(255,255,255,0.04)",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <svg viewBox="0 0 64 64" width={64} height={64} fill="none" aria-hidden="true">
          <circle cx="32" cy="32" r="28" stroke="rgba(255,255,255,0.12)" strokeWidth="1.5" />
          <circle cx="32" cy="32" r="21" stroke="rgba(255,255,255,0.08)" strokeWidth="1.2" />
          <circle cx="32" cy="32" r="14" stroke="rgba(255,255,255,0.1)" strokeWidth="1.2" />
          <circle cx="32" cy="32" r="8" fill="rgba(255,255,255,0.12)" />
          <path
            d="M30 26.5v10.2a3.5 3.5 0 1 1-1.8-3.05V23.2l11-2.2v12.5a3.5 3.5 0 1 1-1.8-3.05V23.6L30 25.1v1.4Z"
            fill="rgba(255,255,255,0.86)"
          />
        </svg>
      </div>

      {/* Track title */}
      <div
        style={{
          maxWidth: "min(680px, 85vw)",
          textAlign: "center",
          fontSize: 18,
          fontWeight: 600,
          letterSpacing: "-0.01em",
          color: "rgba(248, 250, 252, 0.94)",
          overflow: "hidden",
          textOverflow: "ellipsis",
          whiteSpace: "nowrap",
        }}
      >
        {displayTitle}
      </div>

      {/* Codec + channel logos */}
      {(codec || channels) && (
        <div
          style={{
            display: "inline-flex",
            alignItems: "center",
            gap: 10,
            padding: "8px 14px",
            borderRadius: 12,
            background: "rgba(255,255,255,0.05)",
            border: "1px solid rgba(255,255,255,0.1)",
          }}
        >
          {codec && (
            <AudioCodecBadge codec={codec} hint={hint} channels={channels} height={18} />
          )}
          {channels && (
            <AudioChannelBadge channels={channels} hint={hint} height={16} withText />
          )}
        </div>
      )}

      {/* Technical audio meta */}
      {metaLine && (
        <div
          style={{
            fontSize: 12,
            fontWeight: 500,
            color: "rgba(226, 232, 240, 0.62)",
            letterSpacing: "0.02em",
          }}
        >
          {metaLine}
        </div>
      )}
    </div>
  );
};
