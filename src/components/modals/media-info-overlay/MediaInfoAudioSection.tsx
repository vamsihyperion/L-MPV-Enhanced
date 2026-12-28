import React, { useEffect, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import type { MediaInfo, TrackInfo } from "../../../contexts/PlayerStateContext";
import { useTranslation } from "../../../i18n/LanguageContext";
import { getIntlLocale } from "../../../i18n";
import {
  AudioChannelBadge,
  AudioCodecBadge,
} from "../../common/AudioBadges";

/**
 * Props for the audio stream details section.
 */
export interface MediaInfoAudioSectionProps {
  /** Metadata for the currently playing media file. */
  mediaInfo: MediaInfo | null;
  /** Track list so multi-audio files resolve badges from the active track only. */
  tracks?: TrackInfo[];
  /** Current audio stream bitrate in bps. */
  audioBitrate: number;
  /** Current volume level (percentage). */
  currentVolume: number;
}

/**
 * Modular audio stream parameters section (codec, channels, bitrate, volume).
 * In "Capsule" style, rendered as a standalone floating card.
 */
export const MediaInfoAudioSection: React.FC<MediaInfoAudioSectionProps> = ({
  mediaInfo,
  tracks = [],
  audioBitrate,
  currentVolume,
}) => {
  const { dict, locale } = useTranslation();
  const numberLocale = getIntlLocale(locale);
  const [liveSpatialLabel, setLiveSpatialLabel] = useState<string>("");
  const [telemetry, setTelemetry] = useState<{
    cache_duration_secs: number;
    cache_bytes: number;
    cache_speed_bps: number;
    buffering_pct: number;
    media_title: string;
    av_sync_ms: number;
  } | null>(null);

  useEffect(() => {
    let mounted = true;
    const poll = () => {
      invoke<{ preset: string; label: string }>("get_venue_immersion")
        .then((venue) => {
          if (!mounted) return;
          if (venue && venue.preset !== "off") {
            setLiveSpatialLabel(venue.label);
          } else {
            setLiveSpatialLabel("");
          }
        })
        .catch(() => {});
      invoke<{
        cache_duration_secs: number;
        cache_bytes: number;
        cache_speed_bps: number;
        buffering_pct: number;
        media_title: string;
        av_sync_ms: number;
      }>("get_stream_telemetry")
        .then((t) => {
          if (mounted && t) setTelemetry(t);
        })
        .catch(() => {});
    };
    poll();
    const timer = window.setInterval(poll, 1000);
    return () => {
      mounted = false;
      window.clearInterval(timer);
    };
  }, []);

  const channelsCount = Number(mediaInfo?.audio_channels);
  const validChannels =
    Number.isFinite(channelsCount) && channelsCount > 0
      ? String(channelsCount)
      : "";
  const audioCodec = mediaInfo?.audio_codec?.trim() || "";
  const audioCodecDesc = mediaInfo?.audio_codec_desc?.trim() || "";
  const audioAo = mediaInfo?.audio_ao?.trim() || "";
  const audioDevice = mediaInfo?.audio_device?.trim() || "";
  const aoVolume =
    typeof mediaInfo?.ao_volume === "number" && Number.isFinite(mediaInfo.ao_volume) && mediaInfo.ao_volume > 0
      ? Math.round(mediaInfo.ao_volume)
      : null;
  const audioFormat = mediaInfo?.audio_format?.trim() || "";
  const sampleRate =
    typeof mediaInfo?.audio_sample_rate === "number" && mediaInfo.audio_sample_rate > 0
      ? mediaInfo.audio_sample_rate
      : 0;
  const audioText = audioCodecDesc || (
    audioCodec
      ? `${audioCodec}${validChannels ? ` (${validChannels} ${dict.mediaInfoModal.ch})` : ""}`
      : validChannels
      ? `${validChannels} ${dict.mediaInfoModal.ch}`
      : "—"
  );

  const audioTracks = tracks.filter((t) => t.type === "audio");
  const activeAudioTrack = audioTracks.find((t) => t.selected);
  const effectiveAudioCodec = audioCodec || activeAudioTrack?.codec?.trim() || "";
  const effectiveChannels = validChannels || activeAudioTrack?.channels?.trim() || "";
  // Avoid filename poisoning on multi-audio files (e.g. DTS-HDMA.TrueHD5.1.mkv).
  const useFileHint = audioTracks.length <= 1;
  const fileName = mediaInfo?.path ? mediaInfo.path.split(/[/\\]/).pop() || "" : "";
  const badgeHint = [
    audioCodecDesc,
    activeAudioTrack?.title,
    useFileHint ? telemetry?.media_title || mediaInfo?.media_title || "" : "",
    useFileHint ? fileName : "",
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <div className="media-info__section">
      <div className="media-info__row">
        <span className="media-info__label">{dict.mediaInfoModal.audio}</span>
        <span
          className="media-info__value"
          style={{
            display: "inline-flex",
            alignItems: "center",
            justifyContent: "flex-end",
            gap: "8px",
            lineHeight: 0,
            minHeight: "16px",
          }}
          title={audioText}
        >
          {effectiveAudioCodec || effectiveChannels ? (
            <>
              <AudioCodecBadge
                codec={effectiveAudioCodec}
                hint={badgeHint}
                channels={effectiveChannels}
                height={14}
              />
              <AudioChannelBadge
                channels={effectiveChannels}
                hint={badgeHint}
                height={14}
              />
            </>
          ) : (
            "—"
          )}
        </span>
      </div>
      {audioCodecDesc && (
        <div className="media-info__row">
          <span className="media-info__label">Profile</span>
          <span className="media-info__value" title={audioCodecDesc}>{audioCodecDesc}</span>
        </div>
      )}
      {audioAo && (
        <div className="media-info__row">
          <span className="media-info__label">AO</span>
          <span className="media-info__value">{audioAo}</span>
        </div>
      )}
      {audioDevice && (
        <div className="media-info__row">
          <span className="media-info__label">Device</span>
          <span className="media-info__value" title={audioDevice}>{audioDevice}</span>
        </div>
      )}
      {aoVolume !== null && (
        <div className="media-info__row">
          <span className="media-info__label">AO Volume</span>
          <span className="media-info__value">{aoVolume}%</span>
        </div>
      )}
      {validChannels && (
        <div className="media-info__row">
          <span className="media-info__label">Channels</span>
          <span className="media-info__value">{validChannels}</span>
        </div>
      )}
      {audioFormat && (
        <div className="media-info__row">
          <span className="media-info__label">Format</span>
          <span className="media-info__value">{audioFormat}</span>
        </div>
      )}
      {sampleRate > 0 && (
        <div className="media-info__row">
          <span className="media-info__label">Sample Rate</span>
          <span className="media-info__value">
            {sampleRate.toLocaleString(numberLocale)} Hz
          </span>
        </div>
      )}
      <div className="media-info__row">
        <span className="media-info__label">{dict.mediaInfoModal.bitrate}</span>
        <span className="media-info__value">
          {audioBitrate > 0
            ? `${Math.round(audioBitrate / 1000).toLocaleString(numberLocale)} ${dict.mediaInfoModal.kbps}`
            : "—"}
        </span>
      </div>
      <div className="media-info__row">
        <span className="media-info__label">Venue Immersion</span>
        <span
          className="media-info__value"
          title={liveSpatialLabel || mediaInfo?.sofa_file || "OFF"}
          style={{ opacity: (liveSpatialLabel || mediaInfo?.sofa_file) ? 1 : 0.55 }}
        >
          {liveSpatialLabel || mediaInfo?.sofa_file || "OFF"}
        </span>
      </div>
      {telemetry && (telemetry.cache_bytes > 0 || telemetry.cache_duration_secs > 0) && (
        <div className="media-info__row">
          <span className="media-info__label">Cache</span>
          <span className="media-info__value">
            {`${(telemetry.cache_bytes / (1024 * 1024)).toFixed(1)} MiB · ${telemetry.cache_duration_secs.toFixed(1)} s`}
          </span>
        </div>
      )}
      {telemetry && telemetry.cache_speed_bps > 0 && (
        <div className="media-info__row">
          <span className="media-info__label">Demux Speed</span>
          <span className="media-info__value">
            {`${((telemetry.cache_speed_bps * 8) / 1_000_000).toFixed(2)} Mbps`}
          </span>
        </div>
      )}
      {telemetry && telemetry.buffering_pct < 100 && (
        <div className="media-info__row">
          <span className="media-info__label">Buffering</span>
          <span className="media-info__value">{`${Math.round(telemetry.buffering_pct)}%`}</span>
        </div>
      )}
      {telemetry && (
        <div className="media-info__row">
          <span className="media-info__label">A/V Sync</span>
          <span className="media-info__value">
            {`${telemetry.av_sync_ms >= 0 ? "+" : ""}${telemetry.av_sync_ms.toFixed(1)} ms`}
          </span>
        </div>
      )}
      <div className="media-info__row">
        <span className="media-info__label">{dict.mediaInfoModal.volume}</span>
        <span className="media-info__value">{Math.round(currentVolume)}%</span>
      </div>
    </div>
  );
};

