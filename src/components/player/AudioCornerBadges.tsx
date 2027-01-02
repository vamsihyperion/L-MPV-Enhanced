import React from "react";
import type { MediaInfo, TrackInfo } from "../../contexts/PlayerStateContext";
import { useMediaInfoAudioFormats } from "../../hooks/useMediaInfoAudioFormats";
import { useMediaInfoVideoMeta } from "../../hooks/useMediaInfoVideoMeta";
import {
  detectDolbyCinema,
  isDolbyAtmosAudio,
  VIDEO_BADGE_ASSETS,
  type MediaInfoVideoMeta,
} from "../../utils/videoBadgeResolver";
import { AudioChannelBadge, AudioCodecBadge } from "../common/AudioBadges";

export interface AudioCornerBadgesProps {
  visible: boolean;
  isFullscreen: boolean;
  mediaInfo: MediaInfo | null;
  tracks: TrackInfo[];
}

interface ImaxBadgeInfo {
  variant: "GT" | "DIGITAL";
  label: "IMAX GT" | "IMAX Digital";
  ratio: "1.43:1" | "1.90:1";
}

function detectImaxBadge(mediaInfo: MediaInfo | null): ImaxBadgeInfo | null {
  if (!mediaInfo) return null;
  const w =
    (mediaInfo.source_width ?? 0) > 0
      ? mediaInfo.source_width!
      : mediaInfo.width;
  const h =
    (mediaInfo.source_height ?? 0) > 0
      ? mediaInfo.source_height!
      : mediaInfo.height;
  if (!w || !h || w <= 0 || h <= 0) return null;

  const path = (mediaInfo.path || "").toLowerCase();
  const title = (mediaInfo.media_title || "").toLowerCase();
  const isStream = /^https?:\/\//i.test(path);
  const mentionsImax = /\bimax\b/.test(path) || /\bimax\b/.test(title);
  if (isStream && !mentionsImax) return null;

  const r = w / h;
  if (r >= 1.42 && r <= 1.44) {
    return { variant: "GT", label: "IMAX GT", ratio: "1.43:1" };
  }
  if (r >= 1.885 && r <= 1.915) {
    return { variant: "DIGITAL", label: "IMAX Digital", ratio: "1.90:1" };
  }
  return null;
}

const ImaxBadgeSvg: React.FC<{ info: ImaxBadgeInfo }> = ({ info }) => (
  <svg
    viewBox="0 0 112 34"
    height={26}
    role="img"
    aria-label={`${info.label} (${info.ratio})`}
    style={{ display: "block", width: "auto" }}
  >
    <rect x="0" y="0" width="112" height="22" rx="3" fill="#0072CE" />
    <text
      x="56"
      y="17"
      textAnchor="middle"
      fill="#FFFFFF"
      fontFamily="'Arial Black', 'Helvetica Neue', Arial, sans-serif"
      fontWeight="900"
      fontSize="18"
      letterSpacing="3.8"
    >
      IMAX
    </text>
    <text
      x="111"
      y="32"
      textAnchor="end"
      fill="#66B2FF"
      fontFamily="'Inter', 'Segoe UI', Arial, sans-serif"
      fontWeight="700"
      fontSize="8.5"
      letterSpacing={info.variant === "GT" ? "2.4" : "1.6"}
    >
      {info.variant} · {info.ratio}
    </text>
  </svg>
);

interface VideoBadgeFlags {
  resLabel: "8K" | "4K" | null;
  isDolbyVision: boolean;
  isHdr10Plus: boolean;
  textPill: { label: string; bg: string; fg: string; border: string } | null;
}

function detectVideoMetaFlags(
  mediaInfo: MediaInfo | null,
  videoMeta: MediaInfoVideoMeta | null,
): VideoBadgeFlags {
  if (!mediaInfo) {
    return { resLabel: null, isDolbyVision: false, isHdr10Plus: false, textPill: null };
  }
  const w = (mediaInfo.source_width ?? 0) > 0 ? mediaInfo.source_width! : mediaInfo.width;
  const h = (mediaInfo.source_height ?? 0) > 0 ? mediaInfo.source_height! : mediaInfo.height;
  const resLabel: "8K" | "4K" | null =
    w >= 7600 || h >= 4000 ? "8K" : w >= 3800 || h >= 2000 ? "4K" : null;

  const hdr = (mediaInfo.hdr_info || "").trim();
  const hdrLower = hdr.toLowerCase();
  const pathLower = (mediaInfo.path || "").toLowerCase();

  // Prefer MediaInfo Video stream metadata over filename / mpv fallback hints.
  const isDolbyVision =
    Boolean(videoMeta?.isDolbyVision) ||
    hdrLower.includes("dolby") ||
    hdrLower.includes("dovi") ||
    /(dolby[\s._-]*vision|\bdovi\b|\bdvhe\b|\bdvav\b|\bdav1\b)/.test(pathLower);

  const isHdr10Plus =
    !isDolbyVision &&
    (Boolean(videoMeta?.isHdr10Plus) ||
      hdrLower.includes("hdr10+") ||
      /\bhdr10\+|\bhdr10plus\b/.test(pathLower));

  let textPill: VideoBadgeFlags["textPill"] = null;
  if (!isDolbyVision && !isHdr10Plus) {
    if (
      Boolean(videoMeta?.isHdr10) ||
      hdrLower.includes("hdr10") ||
      hdrLower === "pq" ||
      hdrLower === "smpte2084" ||
      /\bhdr10\b/.test(pathLower)
    ) {
      textPill = { label: "HDR10", bg: "rgba(6, 52, 29, 0.88)", fg: "#86EFAC", border: "rgba(34, 197, 94, 0.65)" };
    } else if (Boolean(videoMeta?.isHlg) || hdrLower.includes("hlg") || /\bhlg\b/.test(pathLower)) {
      textPill = { label: "HLG", bg: "rgba(6, 52, 29, 0.88)", fg: "#86EFAC", border: "rgba(34, 197, 94, 0.65)" };
    } else if (hdrLower.includes("hdr") || /\bhdr\b/.test(pathLower)) {
      textPill = { label: "HDR", bg: "rgba(6, 52, 29, 0.88)", fg: "#86EFAC", border: "rgba(34, 197, 94, 0.65)" };
    }
  }

  return { resLabel, isDolbyVision, isHdr10Plus, textPill };
}

/**
 * Top-right stacked audio codec, channel, IMAX, and video metadata (4K/HDR/DV)
 * logos shown whenever the OSC is hovered/visible.
 */
export const AudioCornerBadges: React.FC<AudioCornerBadgesProps> = ({
  visible,
  isFullscreen: _isFullscreen,
  mediaInfo,
  tracks,
}) => {
  const audioTracks = tracks.filter((t) => t.type === "audio");
  const activeIdx = audioTracks.findIndex((t) => t.selected);
  const activeAudioTrack = activeIdx >= 0 ? audioTracks[activeIdx] : undefined;
  const miFormats = useMediaInfoAudioFormats(mediaInfo?.path);
  const videoMeta = useMediaInfoVideoMeta(mediaInfo?.path);
  const miMeta = activeIdx >= 0 ? miFormats[activeIdx] : miFormats[0];
  const codec = mediaInfo?.audio_codec?.trim() || activeAudioTrack?.codec?.trim() || "";
  const fileName = mediaInfo?.path ? mediaInfo.path.split(/[/\\]/).pop() || "" : "";
  // Only fall back to filename/media_title when there is a single audio track
  // (or the active track has no title); prevents multi-audio files like
  // "DTS-HDMA.TrueHD5.1.mkv" from poisoning another track's codec/channel badge.
  const useFileHint = audioTracks.length <= 1;
  const hint = [
    miMeta?.commercialName,
    miMeta?.format,
    miMeta?.formatInfo,
    mediaInfo?.audio_codec_desc,
    activeAudioTrack?.title,
    useFileHint ? mediaInfo?.media_title : "",
    useFileHint ? fileName : "",
  ]
    .filter(Boolean)
    .join(" ");
  const channels =
    mediaInfo?.audio_channels?.trim() || activeAudioTrack?.channels?.trim() || "";
  const hasVideo =
    (mediaInfo?.width ?? 0) > 0 && (mediaInfo?.height ?? 0) > 0 ||
    (mediaInfo?.source_width ?? 0) > 0 && (mediaInfo?.source_height ?? 0) > 0 ||
    tracks.some((t) => t.type === "video");
  const imax = hasVideo ? detectImaxBadge(mediaInfo) : null;
  const videoFlags = detectVideoMetaFlags(mediaInfo, videoMeta);
  const isDolbyCinema = detectDolbyCinema({
    hasVideo,
    isDolbyVision: videoFlags.isDolbyVision,
    audioCodec: codec,
    audioHint: hint,
  });
  const isAtmos = isDolbyAtmosAudio(codec, hint);

  if (
    !codec &&
    !channels &&
    !imax &&
    !videoFlags.resLabel &&
    !videoFlags.isDolbyVision &&
    !videoFlags.isHdr10Plus &&
    !videoFlags.textPill
  ) {
    return null;
  }

  return (
    <div
      aria-hidden="true"
      style={{
        position: "fixed",
        top: 56,
        right: 22,
        zIndex: 40,
        display: "flex",
        flexDirection: "column",
        alignItems: "flex-end",
        gap: 6,
        pointerEvents: "none",
        opacity: visible ? 1 : 0,
        transform: visible ? "translateY(0)" : "translateY(-6px)",
        transition: "opacity 180ms ease, transform 180ms ease",
        filter: "drop-shadow(0 2px 6px rgba(0, 0, 0, 0.75))",
      }}
    >
      {isDolbyCinema && (
        <img
          src={VIDEO_BADGE_ASSETS.dolbyCinema}
          alt="Dolby Cinema"
          style={{ height: 32, width: "auto", objectFit: "contain", display: "block" }}
          draggable={false}
        />
      )}
      {imax && <ImaxBadgeSvg info={imax} />}
      {(videoFlags.resLabel ||
        (!isDolbyCinema && videoFlags.isDolbyVision) ||
        videoFlags.isHdr10Plus ||
        videoFlags.textPill) && (
        <div style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
          {videoFlags.resLabel && (
            <span
              style={{
                fontSize: 9.5,
                fontWeight: 800,
                letterSpacing: "0.06em",
                lineHeight: 1,
                padding: "3px 6px",
                borderRadius: 4,
                background: "rgba(15, 23, 42, 0.86)",
                color: "#F8FAFC",
                border: "1px solid rgba(148, 163, 184, 0.55)",
              }}
            >
              {videoFlags.resLabel}
            </span>
          )}
          {!isDolbyCinema && videoFlags.isDolbyVision && (
            <img
              src={VIDEO_BADGE_ASSETS.dolbyVision}
              alt="Dolby Vision"
              style={{ height: 15, width: "auto", objectFit: "contain", display: "block" }}
              draggable={false}
            />
          )}
          {videoFlags.isHdr10Plus && (
            <img
              src={VIDEO_BADGE_ASSETS.hdr10Plus}
              alt="HDR10+"
              style={{ height: 20, width: "auto", objectFit: "contain", display: "block" }}
              draggable={false}
            />
          )}
          {videoFlags.textPill && (
            <span
              style={{
                fontSize: 9.5,
                fontWeight: 800,
                letterSpacing: "0.06em",
                lineHeight: 1,
                padding: "3px 6px",
                borderRadius: 4,
                background: videoFlags.textPill.bg,
                color: videoFlags.textPill.fg,
                border: `1px solid ${videoFlags.textPill.border}`,
              }}
            >
              {videoFlags.textPill.label}
            </span>
          )}
        </div>
      )}
      {codec &&
        !isDolbyCinema &&
        (isAtmos ? (
          <img
            src={
              hasVideo
                ? VIDEO_BADGE_ASSETS.dolbyAtmosHorizontal
                : VIDEO_BADGE_ASSETS.dolbyAtmosVertical
            }
            alt="Dolby Atmos"
            style={{
              height: hasVideo ? 16 : 30,
              width: "auto",
              objectFit: "contain",
              display: "block",
            }}
            draggable={false}
          />
        ) : (
          <AudioCodecBadge
            codec={codec}
            hint={hint}
            channels={channels}
            height={20}
            fallbackText={false}
          />
        ))}
      {channels && (
        <AudioChannelBadge channels={channels} hint={hint} height={18} withText />
      )}
    </div>
  );
};
