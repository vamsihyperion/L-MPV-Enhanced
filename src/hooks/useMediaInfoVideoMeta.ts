import { useEffect, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import {
  parseMediaInfoVideoMeta,
  type MediaInfoVideoMeta,
} from "../utils/videoBadgeResolver";

interface DetailedMediaInfoResponse {
  text?: string;
  json?: string;
}

const videoMetaCache = new Map<string, MediaInfoVideoMeta | null>();
const inflightVideoMeta = new Map<string, Promise<MediaInfoVideoMeta | null>>();

/**
 * Fetches and caches MediaInfo `Video` HDR metadata (`HDR10+` / `SMPTE ST 2094`,
 * `Dolby Vision`, profile, primaries, transfer) once per local file path.
 */
export function useMediaInfoVideoMeta(mediaPath?: string | null): MediaInfoVideoMeta | null {
  const path = (mediaPath || "").trim();
  const isLocal = Boolean(path) && !path.includes("://");

  const [meta, setMeta] = useState<MediaInfoVideoMeta | null>(() =>
    isLocal ? videoMetaCache.get(path) ?? null : null,
  );

  useEffect(() => {
    if (!isLocal) {
      setMeta(null);
      return;
    }

    if (videoMetaCache.has(path)) {
      setMeta(videoMetaCache.get(path) ?? null);
      return;
    }

    let mounted = true;
    let promise = inflightVideoMeta.get(path);
    if (!promise) {
      promise = invoke<DetailedMediaInfoResponse>("get_detailed_media_info", { path })
        .then((res) => {
          const parsed = res?.text ? parseMediaInfoVideoMeta(res.text) : null;
          videoMetaCache.set(path, parsed);
          inflightVideoMeta.delete(path);
          return parsed;
        })
        .catch(() => {
          inflightVideoMeta.delete(path);
          return null;
        });
      inflightVideoMeta.set(path, promise);
    }

    promise.then((parsed) => {
      if (mounted) setMeta(parsed);
    });

    return () => {
      mounted = false;
    };
  }, [isLocal, path]);

  return meta;
}
