import React from "react";
import {
  resolveAudioChannelBadge,
  resolveAudioCodecBadge,
  type BadgeTone,
} from "../../utils/audioBadgeResolver";

export interface AudioCodecBadgeProps {
  /** Raw codec string from mpv (e.g. "truehd", "eac3", "dts", "flac"). */
  codec?: string | null;
  /** Optional track title or profile hint for Atmos / DTS:X detection. */
  hint?: string | null;
  /** Optional channel count (e.g. "8") to trigger DTS:X for >5.1 DTS streams. */
  channels?: string | number | null;
  /** Visual height of the rendered logo in pixels. */
  height?: number;
  /** Force dark/light asset tone (defaults to dark-UI white logos). */
  tone?: BadgeTone;
  /** Show text fallback when no matching asset exists. */
  fallbackText?: boolean;
  className?: string;
}

/**
 * Monochrome audio codec logo resolved from `public/assets/audio-badges/codec`.
 */
export const AudioCodecBadge: React.FC<AudioCodecBadgeProps> = ({
  codec,
  hint,
  channels,
  height = 14,
  tone = "dark",
  fallbackText = true,
  className = "",
}) => {
  const asset = resolveAudioCodecBadge(codec, hint, tone, channels);
  if (!asset) {
    if (!fallbackText || !codec?.trim()) return null;
    return <span className={`media-info__badge-codec ${className}`}>{codec.trim()}</span>;
  }

  const invertStyle =
    tone === "light" && asset.invertOnLight ? ({ filter: "invert(1)" } as const) : undefined;

  return (
    <img
      src={asset.src}
      alt={asset.alt}
      title={asset.alt}
      className={`audio-codec-badge ${className}`}
      style={{
        height: `${height}px`,
        width: "auto",
        objectFit: "contain",
        display: "inline-block",
        verticalAlign: "middle",
        ...invertStyle,
      }}
      loading="lazy"
      decoding="async"
      draggable={false}
    />
  );
};

export interface AudioChannelBadgeProps {
  /** Channel count or layout string (e.g. "6", "8", "5.1"). */
  channels?: string | number | null;
  /** Optional track title hint to detect height layers (e.g. "5.1.2", "7.1.4"). */
  hint?: string | null;
  /** Visual height of the rendered logo in pixels. */
  height?: number;
  /** Force dark/light asset tone (defaults to dark-UI white logos). */
  tone?: BadgeTone;
  /** Use the `*_text-*.png` asset variant with channel numbers. */
  withText?: boolean;
  className?: string;
}

/**
 * Monochrome audio channel layout badge resolved from
 * `public/assets/audio-badges/channels`, with optional `.2`/`.4` height suffix.
 */
export const AudioChannelBadge: React.FC<AudioChannelBadgeProps> = ({
  channels,
  hint,
  height = 14,
  tone = "dark",
  withText = true,
  className = "",
}) => {
  const asset = resolveAudioChannelBadge(channels, hint, tone, withText);
  if (!asset) return null;

  return (
    <span
      className={`audio-channel-badge ${className}`}
      title={asset.alt}
      style={{
        display: "inline-flex",
        alignItems: "center",
        gap: "2px",
        verticalAlign: "middle",
      }}
    >
      <img
        src={asset.src}
        alt={asset.alt}
        style={{
          height: `${height}px`,
          width: "auto",
          objectFit: "contain",
          display: "block",
        }}
        loading="lazy"
        decoding="async"
        draggable={false}
      />
      {asset.heightSuffix && (
        <span
          className="audio-channel-badge__height"
          style={{
            fontSize: "9px",
            fontWeight: 700,
            lineHeight: 1,
            letterSpacing: "0.02em",
            opacity: 0.9,
          }}
        >
          {asset.heightSuffix}
        </span>
      )}
    </span>
  );
};
