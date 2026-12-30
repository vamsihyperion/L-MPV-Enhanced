import { useEffect, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import {
  parseMediaInfoAudioFormats,
  type MediaInfoAudioMeta,
} from "../utils/audioBadgeResolver";

interface DetailedMediaInfoResponse {
  text?: string;
  json?: string;
}

const formatCache = new Map<string, MediaInfoAudioMeta[]>();
const inflightCache = new Map<string, Promise<MediaInfoAudioMeta[]>>();

/**
 * Fetches and caches MediaInfo `Audio` stream metadata (`Format`, `Format/Info`,
 * `Commercial name`, `Compression mode`) once per file path across all badge
 * surfaces (`PlayerControls`, `AudioCornerBadges`, `AudioPlaceholder`, `TrackPopovers`).
 */
export function useMediaInfoAudioFormats(mediaPath?: string | null): MediaInfoAudioMeta[] {
  const path = (mediaPath || "").trim();
  const isLocal = Boolean(path) && !path.includes("://");

  const [formats, setFormats] = useState<MediaInfoAudioMeta[]>(() =>
    isLocal ? formatCache.get(path) ?? [] : [],
  );

  useEffect(() => {
    if (!isLocal) {
      setFormats([]);
      return;
    }

    const cached = formatCache.get(path);
    if (cached) {
      setFormats(cached);
      return;
    }

    let mounted = true;
    let promise = inflightCache.get(path);
    if (!promise) {
      promise = invoke<DetailedMediaInfoResponse>("get_detailed_media_info", { path })
        .then((res) => {
          const parsed = res?.text ? parseMediaInfoAudioFormats(res.text) : [];
          formatCache.set(path, parsed);
          inflightCache.delete(path);
          return parsed;
        })
        .catch(() => {
          inflightCache.delete(path);
          return [];
        });
      inflightCache.set(path, promise);
    }

    promise.then((parsed) => {
      if (mounted) setFormats(parsed);
    });

    return () => {
      mounted = false;
    };
  }, [isLocal, path]);

  return formats;
}
