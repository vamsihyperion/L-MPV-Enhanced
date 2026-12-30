/**
 * Resolves audio codec and channel layout strings to bundled monochrome badge
 * assets from `public/assets/audio-badges/` (staged from Res-codec-logos).
 */

export type BadgeTone = "light" | "dark";

export interface AudioCodecBadgeAsset {
  /** Public URL path to the SVG or PNG asset. */
  src: string;
  /** Accessible label / tooltip text. */
  alt: string;
  /** Whether a single white-only raster should invert on light themes. */
  invertOnLight?: boolean;
  /** Canonical badge id (e.g., "datmos", "dts-x", "flac"). */
  id: string;
}

export interface AudioChannelBadgeAsset {
  /** Public URL path to the PNG asset. */
  src: string;
  /** Accessible label / tooltip text. */
  alt: string;
  /** Optional height-channel suffix when the source title specifies e.g. 5.1.2 or 7.1.4. */
  heightSuffix?: string;
  /** Canonical badge id (e.g., "51_surround", "71_surround"). */
  id: string;
}

const CODEC_BASE = "/assets/audio-badges/codec";
const CHANNEL_BASE = "/assets/audio-badges/channels";

interface CodecRule {
  id: string;
  alt: string;
  match: (combined: string, codec: string, channelCount: number) => boolean;
  resolve: (tone: BadgeTone) => { src: string; invertOnLight?: boolean };
}

export interface MediaInfoAudioMeta {
  /** MediaInfo "Format" field (e.g. "DTS XLL", "DTS", "E-AC-3 JOC"). */
  format: string;
  /** MediaInfo "Format/Info" field (e.g. "Enhanced AC-3 with Joint Object Coding"). */
  formatInfo: string;
  /** MediaInfo "Commercial name" field (e.g. "DTS-HD Master Audio", "Dolby Digital Plus with Dolby Atmos"). */
  commercialName: string;
  /** MediaInfo "Compression mode" field (e.g. "Lossless / Lossy", "Lossy"). */
  compressionMode: string;
}

/**
 * Parses MediaInfo text output (`Audio` / `Audio #1`, `Audio #2`, ...) and extracts
 * exact `Format`, `Format/Info`, `Commercial name`, and `Compression mode` per stream.
 * Accurately distinguishes DTS-HD MA (`DTS XLL`), DTS Core (`DTS`), DTS:X (`DTS XLL X`),
 * E-AC-3 JOC (Dolby Atmos), plain E-AC-3 (Dolby Digital Plus), and AC-3 (Dolby Digital).
 */
export function parseMediaInfoAudioFormats(rawReport?: string | null): MediaInfoAudioMeta[] {
  if (!rawReport || typeof rawReport !== "string") return [];
  const results: MediaInfoAudioMeta[] = [];
  let current: MediaInfoAudioMeta | null = null;

  for (const rawLine of rawReport.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line) continue;

    // Section header (e.g. "Audio", "Audio #1", "Audio #2", "Video", "Text #1")
    if (!line.includes(":")) {
      if (/^Audio(\s+#\d+)?$/i.test(line)) {
        if (current) results.push(current);
        current = { format: "", formatInfo: "", commercialName: "", compressionMode: "" };
      } else if (/^(General|Video|Text|Image|Menu|Other|Chapters)(\s+#\d+)?$/i.test(line)) {
        if (current) {
          results.push(current);
          current = null;
        }
      }
      continue;
    }

    if (!current) continue;
    const colonIdx = line.indexOf(":");
    const key = line.slice(0, colonIdx).trim().toLowerCase();
    const val = line.slice(colonIdx + 1).trim();
    if (!val) continue;

    if (key === "format") current.format = val;
    else if (key === "format/info") current.formatInfo = val;
    else if (key === "commercial name") current.commercialName = val;
    else if (key === "compression mode") current.compressionMode = val;
  }

  if (current) results.push(current);
  return results;
}

const CODEC_RULES: CodecRule[] = [
  {
    id: "auro-3d",
    alt: "Auro-3D",
    match: (combined, codec) => {
      const auroCapable =
        !codec ||
        codec.includes("pcm") ||
        codec.includes("lpcm") ||
        codec.includes("truehd") ||
        codec.includes("flac") ||
        codec.includes("dts") ||
        codec.includes("dca") ||
        codec.includes("mlp");
      return auroCapable && /\b(auro[\s_-]*3d|a3ds|octopus)\b/.test(combined);
    },
    resolve: () => ({ src: `${CODEC_BASE}/auro-3d.png`, invertOnLight: true }),
  },
  // DTS:X checked BEFORE Dolby Atmos so DTS:X tracks mentioning Atmos objects stay DTS:X.
  {
    id: "dts-x",
    alt: "DTS:X",
    match: (combined, codec) => {
      const isDts =
        codec.includes("dts") ||
        codec.includes("dca") ||
        (!codec && /\bdts\b/.test(combined));
      return isDts && /\b(dts[\s:_-]*x|xll\s*x|dts[\s_-]*xll[\s_-]*x)\b/.test(combined);
    },
    resolve: () => ({ src: `${CODEC_BASE}/dts-x.svg`, invertOnLight: true }),
  },
  {
    id: "datmos-truehd",
    alt: "Dolby Atmos TrueHD",
    match: (combined, codec) => {
      if (codec.includes("dts") || codec.includes("dca")) return false;
      const isTrueHd =
        codec.includes("truehd") ||
        codec.includes("mlp") ||
        /\b(truehd|mlp\s*fba)\b/.test(combined);
      return (
        isTrueHd &&
        /\b(atmos|truehd[\s_-]*atmos|16-ch)\b/.test(combined)
      );
    },
    resolve: () => ({ src: `${CODEC_BASE}/datmos-truehd.svg`, invertOnLight: true }),
  },
  {
    id: "datmos",
    alt: "Dolby Atmos",
    match: (combined, codec) => {
      // Never label DTS/DCA streams as Dolby Atmos.
      if (codec.includes("dts") || codec.includes("dca")) return false;
      const atmosCapable =
        !codec ||
        codec.includes("truehd") ||
        codec.includes("eac3") ||
        codec.includes("e-ac-3") ||
        codec.includes("ec-3") ||
        codec.includes("ac3") ||
        codec.includes("ac4") ||
        codec.includes("mlp");
      return (
        atmosCapable &&
        /\b(atmos|joc|joint\s*object\s*coding|ddp[\s_-]*atmos|truehd[\s_-]*atmos|ec\+3)\b/.test(combined)
      );
    },
    resolve: () => ({ src: `${CODEC_BASE}/datmos.svg`, invertOnLight: true }),
  },
  {
    id: "dts-hd-ma",
    alt: "DTS-HD Master Audio",
    match: (combined, codec) => {
      const isDts =
        codec.includes("dts") ||
        codec.includes("dca") ||
        (!codec && /\bdts\b/.test(combined));
      return (
        isDts &&
        /\b(dts[\s_-]*hd[\s_-]*ma|dts[\s_-]*xll|master\s*audio|xll)\b/.test(combined)
      );
    },
    resolve: () => ({ src: `${CODEC_BASE}/dts-hd-ma.png` }),
  },
  {
    id: "dts-es",
    alt: "DTS-ES",
    match: (combined, codec) => {
      const isDts =
        codec.includes("dts") ||
        codec.includes("dca") ||
        (!codec && /\bdts\b/.test(combined));
      return isDts && /\bdts[\s_-]*es\b/.test(combined);
    },
    resolve: () => ({ src: `${CODEC_BASE}/dts-es.png` }),
  },
  {
    id: "sony-ra",
    alt: "360 Reality Audio",
    match: (combined) => /\b(360\s*ra|sony\s*ra|mha1|mhm1)\b/.test(combined),
    resolve: (tone) => ({
      src: `${CODEC_BASE}/sony-ra-${tone === "dark" ? "white" : "black"}.png`,
    }),
  },
  {
    id: "mqa",
    alt: "MQA",
    match: (combined) => /\bmqa\b/.test(combined),
    resolve: () => ({ src: `${CODEC_BASE}/mqa-horizontal.png`, invertOnLight: true }),
  },
  {
    id: "dts",
    alt: "DTS",
    match: (_, codec) => codec.includes("dts") || codec.includes("dca"),
    resolve: () => ({
      src: `${CODEC_BASE}/dts-orange.png`,
    }),
  },
  {
    id: "truehd",
    alt: "Dolby TrueHD",
    match: (_, codec) => codec.includes("truehd"),
    resolve: () => ({ src: `${CODEC_BASE}/truehd.png`, invertOnLight: true }),
  },
  {
    id: "mlp",
    alt: "MLP Lossless",
    match: (_, codec) => codec.includes("mlp"),
    resolve: (tone) => ({
      src: `${CODEC_BASE}/mlp-${tone === "dark" ? "white" : "black"}.png`,
    }),
  },
  {
    id: "ddp",
    alt: "Dolby Digital Plus",
    match: (combined, codec) =>
      codec.includes("eac3") ||
      codec.includes("e-ac-3") ||
      codec.includes("ec-3") ||
      /\b(e-ac-3|eac3|ddp|dd\+|dolby\s*digital\s*plus)\b/.test(combined),
    resolve: () => ({ src: `${CODEC_BASE}/ddp.svg`, invertOnLight: true }),
  },
  {
    id: "ac3",
    alt: "Dolby Digital",
    match: (_, codec) => codec.includes("ac3"),
    resolve: (tone) => ({
      src: `${CODEC_BASE}/ac3-${tone === "dark" ? "white" : "black"}.png`,
    }),
  },
  {
    id: "flac",
    alt: "FLAC",
    match: (_, codec) => codec.includes("flac"),
    resolve: (tone) => ({
      src: `${CODEC_BASE}/flac-${tone === "dark" ? "white" : "black"}.png`,
    }),
  },
  {
    id: "alac",
    alt: "ALAC",
    match: (_, codec) => codec.includes("alac"),
    resolve: (tone) => ({
      src: `${CODEC_BASE}/alac-${tone === "dark" ? "white" : "black"}.png`,
    }),
  },
  {
    id: "aac",
    alt: "AAC",
    match: (_, codec) => codec.includes("aac"),
    resolve: (tone) => ({
      src: `${CODEC_BASE}/aac-${tone === "dark" ? "white" : "black"}.png`,
    }),
  },
  {
    id: "opus",
    alt: "Opus",
    match: (_, codec) => codec.includes("opus"),
    resolve: (tone) => ({
      src: `${CODEC_BASE}/opus-${tone === "dark" ? "white" : "black"}.png`,
    }),
  },
  {
    id: "ogg",
    alt: "Vorbis / Ogg",
    match: (_, codec) => codec.includes("vorbis") || codec.includes("ogg"),
    resolve: (tone) => ({
      src: `${CODEC_BASE}/ogg-${tone === "dark" ? "white" : "black"}.png`,
    }),
  },
  {
    id: "dsd",
    alt: "DSD",
    match: (_, codec) => codec.includes("dsd"),
    resolve: (tone) => ({
      src: `${CODEC_BASE}/dsd-${tone === "dark" ? "white" : "black"}.png`,
    }),
  },
  {
    id: "dxd",
    alt: "DXD",
    match: (combined) => /\bdxd\b/.test(combined),
    resolve: (tone) => ({
      src: `${CODEC_BASE}/dxd-${tone === "dark" ? "white" : "black"}.png`,
    }),
  },
  {
    id: "pcm-aiff",
    alt: "AIFF PCM",
    match: (_, codec) => codec.includes("aiff"),
    resolve: (tone) => ({
      src: `${CODEC_BASE}/pcm-aiff-${tone === "dark" ? "white" : "black"}.png`,
    }),
  },
  {
    id: "pcm-wav",
    alt: "WAV PCM",
    match: (_, codec) => codec.includes("wav") && !codec.includes("wavpack"),
    resolve: (tone) => ({
      src: `${CODEC_BASE}/pcm-wav-${tone === "dark" ? "white" : "black"}.png`,
    }),
  },
  {
    id: "wavpack",
    alt: "WavPack",
    match: (_, codec) => codec.includes("wavpack") || codec === "wv",
    resolve: (tone) => ({
      src: `${CODEC_BASE}/wavpack-${tone === "dark" ? "white" : "black"}.png`,
    }),
  },
  {
    id: "pcm",
    alt: "PCM",
    match: (_, codec) => codec.includes("pcm") || codec.includes("lpcm"),
    resolve: (tone) => ({
      src: `${CODEC_BASE}/pcm-${tone === "dark" ? "white" : "black"}.png`,
    }),
  },
  {
    id: "mp3",
    alt: "MP3",
    match: (_, codec) => codec.includes("mp3"),
    resolve: (tone) => ({
      src: `${CODEC_BASE}/mp3-${tone === "dark" ? "white" : "black"}.png`,
    }),
  },
  {
    id: "mp2",
    alt: "MP2",
    match: (_, codec) => codec.includes("mp2"),
    resolve: (tone) => ({
      src: `${CODEC_BASE}/mp2-${tone === "dark" ? "white" : "black"}.png`,
    }),
  },
  {
    id: "ape",
    alt: "APE",
    match: (_, codec) => codec.includes("ape") || codec.includes("monkey"),
    resolve: (tone) => ({
      src: `${CODEC_BASE}/ape-${tone === "dark" ? "white" : "black"}.png`,
    }),
  },
  {
    id: "tak",
    alt: "TAK",
    match: (_, codec) => codec === "tak",
    resolve: (tone) => ({
      src: `${CODEC_BASE}/tak-${tone === "dark" ? "white" : "black"}.png`,
    }),
  },
  {
    id: "tta",
    alt: "TTA",
    match: (_, codec) => codec === "tta",
    resolve: (tone) => ({
      src: `${CODEC_BASE}/tta-${tone === "dark" ? "white" : "black"}.png`,
    }),
  },
  {
    id: "wma",
    alt: "WMA",
    match: (_, codec) => codec.includes("wma"),
    resolve: (tone) => ({
      src: `${CODEC_BASE}/wma-${tone === "dark" ? "white" : "black"}.png`,
    }),
  },
  {
    id: "musepack",
    alt: "Musepack",
    match: (_, codec) => codec.includes("musepack") || codec.includes("mpc"),
    resolve: (tone) => ({
      src: `${CODEC_BASE}/musepack-${tone === "dark" ? "white" : "black"}.png`,
    }),
  },
  {
    id: "amr",
    alt: "AMR",
    match: (_, codec) => codec.includes("amr"),
    resolve: (tone) => ({
      src: `${CODEC_BASE}/amr-${tone === "dark" ? "white" : "black"}.png`,
    }),
  },
  {
    id: "spx",
    alt: "Speex",
    match: (_, codec) => codec.includes("speex") || codec === "spx",
    resolve: (tone) => ({
      src: `${CODEC_BASE}/spx-${tone === "dark" ? "white" : "black"}.png`,
    }),
  },
  {
    id: "usac",
    alt: "USAC / xHE-AAC",
    match: (_, codec) => codec.includes("usac") || codec.includes("xhe"),
    resolve: (tone) => ({
      src: `${CODEC_BASE}/usac-${tone === "dark" ? "white" : "black"}.png`,
    }),
  },
];

const CHANNEL_FILE_MAP: Record<number, { id: string; alt: string }> = {
  1: { id: "10_mono", alt: "1.0 Mono" },
  2: { id: "20_stereo", alt: "2.0 Stereo" },
  3: { id: "30_center", alt: "3.0" },
  4: { id: "40_quad", alt: "4.0 Quad" },
  5: { id: "50_surround", alt: "5.0 Surround" },
  6: { id: "51_surround", alt: "5.1 Surround" },
  7: { id: "61_surround", alt: "6.1 Surround" },
  8: { id: "71_surround", alt: "7.1 Surround" },
  10: { id: "91_surround", alt: "9.1 Surround" },
  12: { id: "111_surround", alt: "11.1 Surround" },
};

/**
 * Resolves an audio codec string (plus optional track title/profile hint) to a
 * logo asset.
 */
export function resolveAudioCodecBadge(
  codecRaw?: string | null,
  hintRaw?: string | null,
  tone: BadgeTone = "dark",
  channelsRaw?: string | number | null,
): AudioCodecBadgeAsset | null {
  const codec = (codecRaw ?? "").trim().toLowerCase();
  const hint = (hintRaw ?? "").trim().toLowerCase();
  const combined = `${codec} ${hint}`.trim();
  if (!combined) return null;

  const chNum = Number(String(channelsRaw ?? "").trim());
  const channelCount = Number.isFinite(chNum) && chNum > 0 ? Math.round(chNum) : 0;

  for (const rule of CODEC_RULES) {
    if (rule.match(combined, codec, channelCount)) {
      const resolved = rule.resolve(tone);
      return {
        id: rule.id,
        alt: rule.alt,
        src: resolved.src,
        invertOnLight: resolved.invertOnLight,
      };
    }
  }
  return null;
}

/**
 * Resolves a channel count string (e.g. `"6"`, `"8"`, `"5.1"`) and optional
 * title hint (for detecting `"5.1.2"` / `"7.1.4"` height suffixes) to a channel
 * layout logo asset.
 */
export function resolveAudioChannelBadge(
  channelsRaw?: string | number | null,
  hintRaw?: string | null,
  tone: BadgeTone = "dark",
  withText = true,
): AudioChannelBadgeAsset | null {
  const hint = (hintRaw ?? "").trim();
  const raw = String(channelsRaw ?? "").trim().toLowerCase();

  let count = Number.NaN;
  const numeric = Number(raw);
  if (Number.isFinite(numeric) && numeric > 0) {
    count = Math.round(numeric);
  } else if (raw === "mono") {
    count = 1;
  } else if (raw === "stereo") {
    count = 2;
  } else if (raw.includes("11.1")) {
    count = 12;
  } else if (raw.includes("9.1")) {
    count = 10;
  } else if (raw.includes("7.1")) {
    count = 8;
  } else if (raw.includes("6.1")) {
    count = 7;
  } else if (raw.includes("5.1")) {
    count = 6;
  } else if (raw.includes("5.0")) {
    count = 5;
  } else if (raw.includes("4.0") || raw.includes("quad")) {
    count = 4;
  } else if (raw.includes("3.0")) {
    count = 3;
  }

  // Detect explicit height / Auro layout notation in track title or filename
  const auroLayoutMatch = /\b(11|10|9|13)\.1\b/.exec(hint);
  if (auroLayoutMatch) {
    const auroBase = Number(auroLayoutMatch[1]);
    if (auroBase >= 11) count = 12;
    else count = 10;
  }

  const heightMatch = /\b([579])\.1\.([246])\b/.exec(hint);
  let heightSuffix: string | undefined;
  if (heightMatch) {
    heightSuffix = `.${heightMatch[2]}`;
    if (!Number.isFinite(count) || count <= 0) {
      const base = Number(heightMatch[1]);
      count = base === 5 ? 6 : base === 7 ? 8 : 10;
    }
  }

  const mapped = CHANNEL_FILE_MAP[count];
  if (!mapped) return null;

  const variant = withText ? "_text" : "";
  const suffix = tone === "dark" ? "white" : "black";

  return {
    id: mapped.id,
    alt: heightSuffix ? `${mapped.alt} (${heightMatch?.[0]})` : mapped.alt,
    src: `${CHANNEL_BASE}/${mapped.id}${variant}-${suffix}.png`,
    heightSuffix,
  };
}
