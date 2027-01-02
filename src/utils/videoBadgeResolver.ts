/**
 * Pure MediaInfo Video metadata parser and badge resolver for
 * HDR10+, Dolby Vision, Dolby Cinema, and Dolby Atmos orientation.
 */

export interface MediaInfoVideoMeta {
  hdrFormat: string;
  hdrFormatCompatibility: string;
  codecId: string;
  colorPrimaries: string;
  transferCharacteristics: string;
  isHdr10Plus: boolean;
  isDolbyVision: boolean;
  dolbyVisionProfile: number | null;
  isHdr10: boolean;
  isHlg: boolean;
}

const HDR10_PLUS_RE = /hdr10\+|hdr10plus|smpte\s*st\s*2094(?:-40)?|st\s*2094/i;
const DOVI_RE = /dolby\s*vision|\bdvhe\b|\bdvh1\b|\bdvav\b|\bdav1\b/i;
const DOVI_PROFILE_RE = /profile\s*(\d+)/i;
const HDR10_RE = /\bhdr10\b|smpte\s*st\s*2086|smpte2084/i;
const HLG_RE = /\bhlg\b|arib\s*std-b67/i;

/**
 * Parses the first `Video` section from MediaInfo plain-text output.
 */
export function parseMediaInfoVideoMeta(rawText: string): MediaInfoVideoMeta | null {
  if (!rawText) return null;
  const lines = rawText.split(/\r?\n/);
  let inVideo = false;
  let foundVideo = false;

  let hdrFormat = "";
  let hdrFormatCompatibility = "";
  let codecId = "";
  let colorPrimaries = "";
  let transferCharacteristics = "";
  let profileLine = "";

  for (const rawLine of lines) {
    const trimmed = rawLine.trim();
    if (!trimmed) {
      if (inVideo) break;
      continue;
    }
    if (!rawLine.includes(":")) {
      const section = trimmed.toLowerCase();
      if (section === "video" || /^video\s*#\d+$/.test(section)) {
        inVideo = true;
        foundVideo = true;
        continue;
      }
      if (inVideo) break;
      continue;
    }
    if (!inVideo) continue;

    const colonIdx = rawLine.indexOf(":");
    const key = rawLine.slice(0, colonIdx).trim().toLowerCase();
    const val = rawLine.slice(colonIdx + 1).trim();

    if (key === "hdr format" || key === "hdr_format") {
      hdrFormat = [hdrFormat, val].filter(Boolean).join(" ");
    } else if (key === "hdr format/compatibility" || key === "hdr_format_compatibility") {
      hdrFormatCompatibility = [hdrFormatCompatibility, val].filter(Boolean).join(" ");
    } else if (key === "codec id" || key === "codec id/info") {
      codecId = [codecId, val].filter(Boolean).join(" ");
    } else if (key === "color primaries") {
      colorPrimaries = val;
    } else if (key === "transfer characteristics") {
      transferCharacteristics = val;
    } else if (key === "profile" || key === "format profile") {
      profileLine = [profileLine, val].filter(Boolean).join(" ");
    }
  }

  if (!foundVideo) return null;

  const combined = `${hdrFormat} ${hdrFormatCompatibility} ${codecId}`.toLowerCase();
  const isDolbyVision = DOVI_RE.test(combined);
  const isHdr10Plus = HDR10_PLUS_RE.test(combined);
  const isHlg = HLG_RE.test(`${hdrFormat} ${hdrFormatCompatibility} ${transferCharacteristics}`);
  const isHdr10 =
    !isHdr10Plus &&
    (HDR10_RE.test(combined) ||
      (transferCharacteristics.toLowerCase() === "pq" &&
        colorPrimaries.toLowerCase().includes("2020")));

  let dolbyVisionProfile: number | null = null;
  if (isDolbyVision) {
    const match = `${hdrFormat} ${profileLine}`.match(DOVI_PROFILE_RE);
    if (match) {
      const parsed = Number.parseInt(match[1], 10);
      if (Number.isFinite(parsed)) dolbyVisionProfile = parsed;
    }
  }

  return {
    hdrFormat,
    hdrFormatCompatibility,
    codecId,
    colorPrimaries,
    transferCharacteristics,
    isHdr10Plus,
    isDolbyVision,
    dolbyVisionProfile,
    isHdr10,
    isHlg,
  };
}

/**
 * True when audio is any Dolby-certified codec (Atmos, TrueHD, E-AC-3 / DD+, AC-3 / DD).
 */
export function isDolbyAudioCertified(codec: string, hint = ""): boolean {
  const s = `${codec} ${hint}`.toLowerCase();
  return /\b(atmos|truehd|mlp\s*fba|e-?ac-?3|eac3|ac-?3|ac3|dolby\s*digital|dd\+|ddp|dolby|joc)\b/.test(
    s,
  );
}

/**
 * True when audio is specifically Dolby Atmos (TrueHD Atmos or E-AC-3 JOC / DD+ Atmos).
 */
export function isDolbyAtmosAudio(codec: string, hint = ""): boolean {
  const s = `${codec} ${hint}`.toLowerCase();
  return /\b(atmos|joc)\b/.test(s);
}

/**
 * Returns true when BOTH video is Dolby Vision AND audio is Dolby-certified.
 * Always returns false for audio-only playback (`hasVideo === false`).
 */
export function detectDolbyCinema(args: {
  hasVideo: boolean;
  isDolbyVision: boolean;
  audioCodec: string;
  audioHint?: string;
}): boolean {
  if (!args.hasVideo || !args.isDolbyVision) return false;
  return isDolbyAudioCertified(args.audioCodec, args.audioHint ?? "");
}

/**
 * Asset paths under `public/assets/video-badges/` (processed tightly cropped white/color PNGs).
 */
export const VIDEO_BADGE_ASSETS = {
  dolbyCinema: "/assets/video-badges/dolby-cinema.png",
  dolbyVision: "/assets/video-badges/dolby-vision.png",
  hdr10Plus: "/assets/video-badges/hdr10-plus.png",
  dolbyAtmosHorizontal: "/assets/video-badges/dolby-atmos-horizontal.png",
  dolbyAtmosVertical: "/assets/video-badges/dolby-atmos-vertical.png",
} as const;
