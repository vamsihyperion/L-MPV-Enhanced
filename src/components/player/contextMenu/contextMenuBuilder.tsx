import React from "react";
import {
  Monitor,
  RotateCw,
  Zap,
  Info,
  Settings,
  Repeat,
  Shuffle,
  Film,
  Search,
  Flame,
  Images,
} from "lucide-react";
import {
  MenuFolderIcon,
  MenuBookIcon,
  MenuTrashIcon,
  MenuAudioLinesIcon,
  MenuSubtitlesIcon,
  MenuSparklesIcon,
  MenuCpuIcon,
  MenuPinIcon,
  MenuCameraIcon,
  MenuFileTextIcon,
  MenuSlidersIcon,
  MenuClockIcon,
  MenuTimerIcon,
  MenuLayoutIcon,
  MenuEyeIcon,
} from "./MenuHoverIcons";
import type {
  TrackDownloadState,
  TrackInfo,
} from "../../../contexts/PlayerStateContext";
import type { TranslationDict } from "../../../i18n/types";
import type { LayoutEntry } from "../../../utils/contextMenuLayout";
import type { RecentFile } from "../../../utils/recentFilesUtils";
import type { SettingsPreset } from "../../../utils/presetsUtils";
import type { ModelFileItem } from "../../upscale/types";
import type { AmbientMode } from "../../../utils/ambientSettingsUtils";
import type { TimeDisplayPosition } from "../../../utils/timePositionUtils";
import type { TimeFormatMode } from "../../../utils/timeFormatUtils";
import type { ControlBarStyle } from "../../../theme/controlBarStyle";
import type { PlayerTheme } from "../../../theme/liquidGlass/preferences";
import type {
  HeatmapConfig,
  HeatmapDataSource,
  HeatmapStyle,
} from "../heatmap";
import { BUILT_IN_PRESETS } from "../../../utils/presetsUtils";
import { TIME_POSITION_OPTIONS } from "../../../utils/timePositionUtils";
import { TIME_FORMAT_OPTIONS } from "../../../utils/timeFormatUtils";
import { getKeyDisplay } from "../../../utils/hotkeyUtils";
import { truncateMiddle } from "../../../utils/textUtils";
import type { MenuIconMotion } from "./menuIconMotion";

export interface MenuItem {
  id?: string;
  type: "item" | "divider" | "submenu" | "track" | "header";
  icon?: React.ReactNode;
  iconMotion?: MenuIconMotion;
  label?: string;
  shortcut?: string;
  action?: () => void;
  active?: boolean;
  /** Visual indicator type when active=true: "dot" (radio dot) or "check" (checkmark). */
  indicator?: "dot" | "check";
  disabled?: boolean;
  title?: string;
  /** Quick tooltip text shown via the inline "i" info button. */
  info?: string;
  children?: MenuItem[];
  submenuClassName?: string;
  track?: TrackInfo;
  onDownload?: () => void;
  onCancelDownload?: () => void;
  isDownloading?: boolean;
  isDownloadCompleted?: boolean;
  downloadProgress?: number;
  downloadTitle?: string;
  isExternal?: boolean;
  externalTooltip?: string;
}

/** List of toggleable bottom control bar buttons. */
export const CONTROL_BUTTON_ITEMS = [
  { id: "seekButtons", defaultChecked: true },
  { id: "repeat", defaultChecked: true },
  { id: "shuffle", defaultChecked: true },
  { id: "alwaysOnTop", defaultChecked: true },
  { id: "info", defaultChecked: true },
  { id: "mediaInfo", defaultChecked: true },
  { id: "visualizer", defaultChecked: true },
  { id: "screenshot", defaultChecked: true },
  { id: "playlist", defaultChecked: true },
  { id: "fullscreen", defaultChecked: true },
  { id: "skipOpening", defaultChecked: false },
  { id: "speed", defaultChecked: false },
] as const;

/** Static icon nodes to avoid unnecessary VNode recreations during render. */
export const STATIC_ICONS = {
  openFile: <MenuFolderIcon />,
  openFileSub: <MenuFolderIcon />,
  film: <Film size={18} />,
  trash: <MenuTrashIcon />,
  search: <Search size={18} />,
  audioTrack: <MenuAudioLinesIcon />,
  subtitleTrack: <MenuSubtitlesIcon />,
  chapters: <MenuBookIcon />,
  aspectRatio: <Monitor size={18} />,
  rotation: <RotateCw size={18} />,
  ambient: <MenuSparklesIcon />,
  speed: <Zap size={18} />,
  upscale: <MenuCpuIcon />,
  repeatMode: <Repeat size={18} />,
  shuffle: <Shuffle size={18} />,
  alwaysOnTop: <MenuPinIcon />,
  screenshot: <MenuCameraIcon />,
  screenshotsGallery: <Images size={18} />,
  mediaInfo: <Info size={18} />,
  detailedMediaInfo: <MenuFileTextIcon />,
  presets: <MenuSlidersIcon />,
  timePosition: <MenuClockIcon />,
  timeFormat: <MenuTimerIcon />,
  controlBarStyle: <MenuLayoutIcon />,
  heatmap: <Flame size={18} />,
  controlButtonsVisibility: <MenuEyeIcon />,
  settings: <Settings size={18} />,
};

export interface ContextMenuBuilderParams {
  dict: TranslationDict;
  hasMedia: boolean;
  menuLayout: LayoutEntry[];
  recentFiles: RecentFile[];
  audioTracks: TrackInfo[];
  audioDevices?: Array<{ name: string; description: string; active: boolean }>;
  subTracks: TrackInfo[];
  downloadingTrackKey: string | null;
  trackDownloadState?: TrackDownloadState | null;
  ambientMode: AmbientMode;
  currentSpeed: number;
  currentRotation: number;
  frameMode: "stretch" | "fit" | "fill";
  repeatMode: 0 | 1 | 2;
  currentTimePos: TimeDisplayPosition;
  timeFormat: TimeFormatMode;
  playerTheme: PlayerTheme;
  controlBarStyle: ControlBarStyle;
  classicStyle: "modern" | "docked";
  userPresets: SettingsPreset[];
  activePresetId: string | null;
  upscaleModels: ModelFileItem[];
  upscaleMode: "off" | "ai";
  selectedModel: string;
  selectedSlot: number;
  visibleButtons: Record<string, boolean>;
  hotkeys: Record<string, string[]>;

  // Callbacks
  onOpenFile?: (filePath?: string) => void;
  onShowChapters: () => void;
  onShowScreenshots?: () => void;
  onShowSubtitlesSearch?: () => void;
  onShowMediaInfo: () => void;
  onShowDetailedMediaInfo?: () => void;
  onShowSettings: () => void;
  handleClose: () => void;
  handleSelectAudio: (id: number) => void;
  handleSelectAudioDevice?: (deviceName: string, description: string) => void;
  venuePreset?: string;
  handleSelectVenuePreset?: (preset: string, label: string) => void;
  handleOpenDiscIso?: (discType: "bluray" | "dvd") => void;
  handleOpenStreamUrl?: () => void;
  handleOpenClipboardUrl?: () => void;
  handleOpenM3u8File?: () => void;
  shaders?: Array<{ rel_path: string; abs_path: string; label: string; category: string }>;
  activeShader?: string;
  handleSelectShader?: (path: string, label: string) => void;
  handleSelectShaderChain?: (relPaths: string[], label: string) => void;
  handleImportShaders?: () => void;
  gpuState?: {
    mode: string;
    selected_adapter: string;
    active_adapter: string;
    recommended_mode: string;
    adapters: Array<{
      name: string;
      vendor_id: number;
      vendor_name: string;
      dedicated_vram_mb: number;
      is_discrete: boolean;
      is_software: boolean;
    }>;
  } | null;
  gpuNeedsRestart?: boolean;
  handleSetGpuMode?: (mode: string, adapter?: string) => void;
  handleRestartForGpu?: () => void;
  videoState?: {
    hwdec: string;
    video_sync: string;
    tone_mapping: string;
    hdr_compute_peak: string;
    target_colorspace_hint: string;
    target_trc: string;
    target_peak: string;
    gamut_mapping_mode: string;
    icc_profile_auto: string;
    deband: string;
    deinterlace: string;
    interpolation: string;
    video_aspect_override: string;
    brightness: number;
    contrast: number;
    saturation: number;
    gamma: number;
    hue: number;
    zoom: number;
    edition: number;
    edition_count: number;
    edition_titles?: string[];
    ytdl_format?: string;
    is_stream?: boolean;
    vo?: string;
    display_hdr_supported?: boolean;
    display_hdr_enabled?: boolean;
  } | null;
  handleSetDvSafeMode?: (enabled: boolean) => void;
  handleSetHwdec?: (mode: string, label: string) => void;
  handleSetVideoSync?: (mode: string, label: string) => void;
  handleSetHdrOption?: (key: string, value: string, label: string) => void;
  handleSetVideoProperty?: (key: string, value: string, label: string) => void;
  handleSetYtdlQuality?: (maxHeight: number, label: string) => void;
  handleCopyFilePath?: () => void;
  handleCopyVideoMetadata?: () => void;
  handleCheckForUpdates?: () => void;
  handleQuitApp?: () => void;
  handleSelectSub: (id: number) => void;
  handleDisableSubs: () => void;
  handleLoadAudioFile: () => void;
  handleLoadSubFile: () => void;
  handleSetSpeed: (speed: number) => void;
  handleSetFrameMode: (mode: "stretch" | "fit" | "fill") => void;
  handleSetRotation: (deg: number) => void;
  handleSetAmbientMode: (mode: AmbientMode) => void;
  handleDownloadTrack: (track: TrackInfo) => void;
  handleCancelDownloadTrack?: (trackKey: string) => void;
  handleToggleAlwaysOnTop: () => void;
  handleTakeScreenshot: () => void;
  handleSetRepeatMode: (mode: 0 | 1 | 2) => void;
  handleToggleShuffle: () => void;
  handleClearRecent: () => void;
  handleApplyPreset: (preset: SettingsPreset) => void;
  handleSetUpscaleOff: () => void;
  handleSelectUpscaleModel: (model: ModelFileItem) => void;
  handleToggleControlButton: (buttonId: string, label: string, currentVal: boolean) => void;
  handleSelectTimePosition: (pos: TimeDisplayPosition, label: string) => void;
  handleSelectTimeFormat: (fmt: TimeFormatMode, label: string) => void;
  handleSelectPlayerTheme: (theme: PlayerTheme, label: string) => void;
  handleSelectControlBarStyle: (style: ControlBarStyle, label: string) => void;
  heatmapConfig: HeatmapConfig;
  handleToggleHeatmap: () => void;
  handleSetHeatmapSource: (source: HeatmapDataSource) => void;
  handleSetHeatmapStyle: (style: HeatmapStyle) => void;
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
 * Divider normalization: removes leading/trailing and consecutive duplicate dividers.
 */
function normalizeMenuItems(rawItems: MenuItem[]): MenuItem[] {
  const normalized: MenuItem[] = [];
  for (const item of rawItems) {
    if (item.type === "divider") {
      if (normalized.length === 0 || normalized[normalized.length - 1].type === "divider") {
        continue;
      }
    }
    normalized.push(item);
  }
  if (normalized.length > 0 && normalized[normalized.length - 1].type === "divider") {
    normalized.pop();
  }
  return normalized;
}

/**
 * Pure factory for building context menu items from the user's layout.
 */
export function buildContextMenuItems(params: ContextMenuBuilderParams): MenuItem[] {
  const {
    dict,
    hasMedia,
    menuLayout,
    recentFiles,
    audioTracks,
    audioDevices = [],
    subTracks,
    downloadingTrackKey,
    trackDownloadState,
    ambientMode,
    currentSpeed,
    currentRotation,
    frameMode,
    repeatMode,
    currentTimePos,
    timeFormat,
    playerTheme,
    controlBarStyle,
    classicStyle,
    userPresets,
    activePresetId,
    upscaleModels,
    upscaleMode,
    selectedModel,
    selectedSlot,
    visibleButtons,
    hotkeys,
    onOpenFile,
    onShowChapters,
    onShowScreenshots,
    onShowSubtitlesSearch,
    onShowMediaInfo,
    onShowDetailedMediaInfo,
    onShowSettings,
    handleClose,
    handleSelectAudio,
    handleSelectAudioDevice,
    venuePreset = "off",
    handleSelectVenuePreset,
    handleOpenDiscIso,
    handleOpenStreamUrl,
    handleOpenClipboardUrl,
    handleOpenM3u8File,
    shaders = [],
    activeShader = "",
    handleSelectShader,
    handleSelectShaderChain,
    handleImportShaders,
    gpuState,
    gpuNeedsRestart,
    handleSetGpuMode,
    handleRestartForGpu,
    videoState,
    handleSetHwdec,
    handleSetVideoSync,
    handleSetHdrOption,
    handleSetVideoProperty,
    handleSetYtdlQuality,
    handleSetDvSafeMode,
    handleCopyFilePath,
    handleCopyVideoMetadata,
    handleCheckForUpdates: _handleCheckForUpdates,
    handleQuitApp,
    handleSelectSub,
    handleDisableSubs,
    handleLoadAudioFile,
    handleLoadSubFile,
    handleSetSpeed,
    handleSetFrameMode,
    handleSetRotation,
    handleSetAmbientMode,
    handleDownloadTrack,
    handleCancelDownloadTrack,
    handleToggleAlwaysOnTop,
    handleTakeScreenshot,
    handleSetRepeatMode,
    handleToggleShuffle,
    handleClearRecent,
    handleApplyPreset,
    handleSetUpscaleOff,
    handleSelectUpscaleModel,
    handleToggleControlButton,
    handleSelectTimePosition,
    handleSelectTimeFormat,
    handleSelectPlayerTheme,
    handleSelectControlBarStyle,
    heatmapConfig,
    handleToggleHeatmap,
    handleSetHeatmapSource,
    handleSetHeatmapStyle,
  } = params;

  const rawItems: MenuItem[] = [];
  const factories: Record<string, (() => MenuItem) | undefined> = {
    open_file: () => ({
      type: "submenu",
      icon: STATIC_ICONS.openFile,
      label: dict.settings.cmenuUI.openFile,
      action: () => {
        onOpenFile?.();
        handleClose();
      },
      submenuClassName: "context-menu__submenu--recent",
      children: [
        {
          type: "item",
          icon: STATIC_ICONS.openFileSub,
          iconMotion: "morph",
          label: dict.settings.cmenuUI.openDisk,
          shortcut: getKeyDisplay(hotkeys.openFile?.[0] || "Ctrl+KeyO"),
          action: () => {
            onOpenFile?.();
            handleClose();
          },
        },
        ...(handleOpenDiscIso
          ? [
              {
                type: "item" as const,
                icon: STATIC_ICONS.film,
                label: dict.enhanced.blurayIso,
                action: () => handleOpenDiscIso("bluray"),
              },
              {
                type: "item" as const,
                icon: STATIC_ICONS.film,
                label: dict.enhanced.dvdIso,
                info: dict.enhanced.dvdIsoInfo,
                action: () => handleOpenDiscIso("dvd"),
              },
            ]
          : []),
        ...(handleOpenStreamUrl || handleOpenClipboardUrl || handleOpenM3u8File
          ? [
              { type: "header" as const, label: dict.enhanced.networkStreamHeader },
              ...(handleOpenStreamUrl
                ? [
                    {
                      type: "item" as const,
                      label: dict.enhanced.openStreamUrl,
                      action: handleOpenStreamUrl,
                    },
                  ]
                : []),
              ...(handleOpenClipboardUrl
                ? [
                    {
                      type: "item" as const,
                      label: dict.enhanced.openClipboardUrl,
                      action: handleOpenClipboardUrl,
                    },
                  ]
                : []),
              ...(handleOpenM3u8File
                ? [
                    {
                      type: "item" as const,
                      label: dict.enhanced.openM3u8File,
                      action: handleOpenM3u8File,
                    },
                  ]
                : []),
              {
                type: "item" as const,
                label: dict.enhanced.cookiesMenuItem,
                info: dict.enhanced.cookiesMenuInfo,
                action: () => {
                  window.dispatchEvent(new CustomEvent("l-mpv-open-cookies-modal"));
                  handleClose();
                },
              },
            ]
          : []),
        { type: "header", label: dict.settings.cmenuUI.groupRecent },
        ...(recentFiles.length > 0
          ? [
              ...recentFiles.map((rf) => ({
                type: "item" as const,
                icon: STATIC_ICONS.film,
                label: rf.title,
                action: () => {
                  onOpenFile?.(rf.path);
                  handleClose();
                },
              })),
              { type: "divider" as const },
              {
                type: "item" as const,
                icon: STATIC_ICONS.trash,
                iconMotion: "morph" as const,
                label: dict.settings.cmenuUI.clearHistory,
                action: handleClearRecent,
              },
            ]
          : [
              {
                type: "item" as const,
                label: dict.settings.cmenuUI.historyEmpty,
                disabled: true,
              },
            ]),
      ],
    }),

    audio_track: () => ({
      type: "submenu",
      icon: STATIC_ICONS.audioTrack,
      label: dict.settings.cmenuUI.audioTrack,
      submenuClassName: "context-menu__submenu--tracks",
      children: [
        { type: "header" as const, label: dict.settings.cmenuUI.groupAudioTracks },
        ...(audioTracks.length > 0
          ? audioTracks.map((t) => {
              const rawTrimmed = t.title?.trim();
              const cleaned = rawTrimmed ? stripSurroundLabel(rawTrimmed) : "";
              const trimmed = cleaned || rawTrimmed;
              const baseTitle = trimmed || dict.settings.cmenuUI.trackLabel(t.id, "");
              const fullTitle = prependLangPrefix(baseTitle, t.lang);
              const label = truncateMiddle(fullTitle, 38);
              const rowKey = `audio-${t.id}`;
              const isMatched = trackDownloadState?.trackKey === rowKey;
              return {
                type: "track" as const,
                track: t,
                label,
                title: fullTitle,
                active: t.selected,
                indicator: "dot" as const,
                action: () => handleSelectAudio(t.id),
                onDownload: () => handleDownloadTrack(t),
                onCancelDownload: () => handleCancelDownloadTrack?.(rowKey),
                isDownloading:
                  (isMatched && trackDownloadState?.status === "running") ||
                  downloadingTrackKey === rowKey,
                isDownloadCompleted:
                  isMatched && trackDownloadState?.status === "completed",
                downloadProgress: isMatched ? trackDownloadState?.progress ?? 0 : 0,
                downloadTitle: dict.settings.cmenuUI.downloadAudio,
                isExternal: Boolean(t.external),
                externalTooltip: dict.controls.externalTrackTooltip,
              };
            })
          : [{ type: "item" as const, label: dict.settings.cmenuUI.noAudio, disabled: true }]),
        { type: "header" as const, label: dict.settings.cmenuUI.groupSubTools },
        {
          type: "item" as const,
          icon: STATIC_ICONS.openFileSub,
          iconMotion: "morph" as const,
          label: dict.settings.cmenuUI.loadAudio,
          disabled: !hasMedia,
          action: handleLoadAudioFile,
        },
        ...(handleSelectVenuePreset
          ? [
              { type: "header" as const, label: "Venue Immersion 360°" },
              {
                type: "item" as const,
                label: "Off",
                active: venuePreset === "off",
                indicator: "dot" as const,
                action: () => handleSelectVenuePreset("off", "OFF"),
              },
              {
                type: "item" as const,
                label: "Studio (35% / 15%)",
                title: "Light air for pop, hip-hop, R&B, close-miked vocals",
                active: venuePreset === "studio",
                indicator: "dot" as const,
                action: () => handleSelectVenuePreset("studio", "Studio"),
              },
              {
                type: "item" as const,
                label: "Hall (65% / 40%)",
                title: "Default balanced stage for acoustic, jazz, rock, live",
                active: venuePreset === "hall",
                indicator: "dot" as const,
                action: () => handleSelectVenuePreset("hall", "Hall"),
              },
              {
                type: "item" as const,
                label: "Dome 7.1.4 (90% / 85%)",
                title: "Wide immersive stage for orchestral, ambient, film scores",
                active: venuePreset === "dome",
                indicator: "dot" as const,
                action: () => handleSelectVenuePreset("dome", "Dome 7.1.4"),
              },
            ]
          : []),
        ...(audioDevices.length > 0 && handleSelectAudioDevice
          ? [
              { type: "header" as const, label: "Output Device" },
              ...audioDevices.map((dev) => ({
                type: "item" as const,
                label: truncateMiddle(dev.description, 38),
                title: dev.description,
                active: dev.active,
                indicator: "dot" as const,
                action: () => handleSelectAudioDevice(dev.name, dev.description),
              })),
            ]
          : []),
      ],
    }),

    subtitle_track: () => ({
      type: "submenu",
      icon: STATIC_ICONS.subtitleTrack,
      label: dict.settings.cmenuUI.subtitles,
      submenuClassName: "context-menu__submenu--tracks",
      children: [
        { type: "header" as const, label: dict.settings.cmenuUI.groupSubTracks },
        {
          type: "track" as const,
          label: dict.settings.cmenuUI.subOff,
          active: !subTracks.some((t) => t.selected),
          indicator: "dot" as const,
          action: handleDisableSubs,
        },
        ...subTracks.map((t) => {
          const trimmed = t.title?.trim();
          const baseTitle = trimmed || dict.settings.cmenuUI.subLabel(t.id, "");
          const fullTitle = prependLangPrefix(baseTitle, t.lang);
          const label = truncateMiddle(fullTitle, 38);
          const rowKey = `sub-${t.id}`;
          const isMatched = trackDownloadState?.trackKey === rowKey;
          return {
            type: "track" as const,
            track: t,
            label,
            title: fullTitle,
            active: t.selected,
            indicator: "dot" as const,
            action: () => handleSelectSub(t.id),
            onDownload: () => handleDownloadTrack(t),
            onCancelDownload: () => handleCancelDownloadTrack?.(rowKey),
            isDownloading:
              (isMatched && trackDownloadState?.status === "running") ||
              downloadingTrackKey === rowKey,
            isDownloadCompleted:
              isMatched && trackDownloadState?.status === "completed",
            downloadProgress: isMatched ? trackDownloadState?.progress ?? 0 : 0,
            downloadTitle: dict.settings.cmenuUI.downloadSub,
            isExternal: Boolean(t.external),
            externalTooltip: dict.controls.externalTrackTooltip,
          };
        }),
        { type: "header" as const, label: dict.settings.cmenuUI.groupSubTools },
        {
          type: "item" as const,
          icon: STATIC_ICONS.search,
          label: dict.settings.cmenuUI.searchSub,
          shortcut: getKeyDisplay(hotkeys.searchSubtitles?.[0] || "Ctrl+KeyF"),
          action: () => {
            onShowSubtitlesSearch?.();
            handleClose();
          },
        },
        {
          type: "item" as const,
          icon: STATIC_ICONS.openFileSub,
          iconMotion: "morph" as const,
          label: dict.settings.cmenuUI.loadSub,
          disabled: !hasMedia,
          action: handleLoadSubFile,
        },
      ],
    }),

    chapters: () => ({
      type: "item",
      icon: STATIC_ICONS.chapters,
      label: dict.settings.cmenuUI.chapters,
      action: () => {
        onShowChapters();
        handleClose();
      },
    }),

    aspect_ratio: () => ({
      type: "submenu",
      icon: STATIC_ICONS.aspectRatio,
      label: dict.settings.cmenuUI.aspect,
      children: [
        { type: "header", label: dict.settings.cmenuUI.groupFrameScale },
        {
          type: "item",
          label: dict.settings.cmenuUI.frameStretch,
          active: frameMode === "stretch",
          indicator: "dot",
          action: () => handleSetFrameMode("stretch"),
        },
        {
          type: "item",
          label: dict.settings.cmenuUI.frameFit,
          active: frameMode === "fit",
          indicator: "dot",
          action: () => handleSetFrameMode("fit"),
        },
        {
          type: "item",
          label: dict.settings.cmenuUI.frameFill,
          active: frameMode === "fill",
          indicator: "dot",
          action: () => handleSetFrameMode("fill"),
        },
      ],
    }),

    rotation: () => ({
      type: "submenu",
      icon: STATIC_ICONS.rotation,
      label: dict.settings.cmenuUI.rotation,
      children: [
        { type: "header", label: dict.settings.cmenuUI.groupRotation },
        {
          type: "item",
          label: dict.settings.cmenuUI.rot0,
          active: currentRotation === 0,
          indicator: "dot",
          action: () => handleSetRotation(0),
        },
        {
          type: "item",
          label: dict.settings.cmenuUI.rot90,
          active: currentRotation === 90,
          indicator: "dot",
          action: () => handleSetRotation(90),
        },
        {
          type: "item",
          label: "180°",
          active: currentRotation === 180,
          indicator: "dot",
          action: () => handleSetRotation(180),
        },
        {
          type: "item",
          label: dict.settings.cmenuUI.rot270,
          active: currentRotation === 270,
          indicator: "dot",
          action: () => handleSetRotation(270),
        },
      ],
    }),

    ambient: () => ({
      type: "submenu",
      icon: STATIC_ICONS.ambient,
      label: dict.settings.cmenuUI.ambient,
      children: [
        { type: "header", label: dict.settings.cmenuUI.groupAmbient },
        {
          type: "item",
          label: dict.settings.cmenuUI.ambOff,
          active: ambientMode === "off",
          indicator: "dot",
          action: () => handleSetAmbientMode("off"),
        },
        {
          type: "item",
          label: dict.settings.cmenuUI.ambBlur,
          active: ambientMode === "blur",
          indicator: "dot",
          action: () => handleSetAmbientMode("blur"),
        },
        {
          type: "item",
          label: (dict.settings.cmenuUI as any).ambAmbilight ?? "AmbiLight",
          active: ambientMode === "ambilight",
          indicator: "dot",
          action: () => handleSetAmbientMode("ambilight" as AmbientMode),
        },
      ],
    }),

    speed: () => ({
      type: "submenu",
      icon: STATIC_ICONS.speed,
      label: dict.settings.cmenuUI.speed,
      children: [
        { type: "header" as const, label: dict.settings.cmenuUI.groupSpeed },
        ...[0.25, 0.5, 0.75, 1.0, 1.25, 1.5, 2.0].map((s) => ({
          type: "item" as const,
          label: `${s}x${s === 1.0 ? dict.settings.cmenuUI.speedNormal : ""}`,
          active: currentSpeed === s,
          indicator: "dot" as const,
          action: () => handleSetSpeed(s),
        })),
      ],
    }),

    upscale: () => ({
      type: "submenu",
      icon: STATIC_ICONS.upscale,
      label: dict.settings.cmenuUI.upscale,
      children: [
        {
          type: "item",
          label: dict.settings.cmenuUI.upscaleOff,
          active: upscaleMode === "off",
          indicator: "dot",
          action: handleSetUpscaleOff,
        },
        { type: "header", label: dict.settings.cmenuUI.groupUpscaleModels },
        ...(upscaleModels.length > 0
          ? upscaleModels.map((m) => ({
              type: "item" as const,
              label: m.display_name || m.filename,
              active:
                upscaleMode === "ai" &&
                (selectedModel === m.filename || selectedSlot === m.slot),
              indicator: "dot" as const,
              action: () => handleSelectUpscaleModel(m),
            }))
          : [
              {
                type: "item" as const,
                label: dict.settings.cmenuUI.noModels,
                disabled: true,
              },
            ]),
      ],
    }),

    repeat_mode: () => ({
      type: "submenu",
      icon: STATIC_ICONS.repeatMode,
      label: dict.settings.cmenuUI.repeatMode,
      children: [
        { type: "header", label: dict.settings.cmenuUI.groupRepeat },
        {
          type: "item",
          label: dict.settings.cmenuUI.repeatOff,
          active: repeatMode === 0,
          indicator: "dot",
          action: () => handleSetRepeatMode(0),
        },
        {
          type: "item",
          label: dict.settings.cmenuUI.repeatOne,
          active: repeatMode === 1,
          indicator: "dot",
          action: () => handleSetRepeatMode(1),
        },
        {
          type: "item",
          label: dict.settings.cmenuUI.repeatAll,
          active: repeatMode === 2,
          indicator: "dot",
          action: () => handleSetRepeatMode(2),
        },
      ],
    }),

    shuffle: () => ({
      type: "item",
      icon: STATIC_ICONS.shuffle,
      label: dict.settings.cmenuUI.shuffle,
      action: handleToggleShuffle,
    }),

    always_on_top: () => ({
      type: "item",
      icon: STATIC_ICONS.alwaysOnTop,
      label: dict.settings.cmenuUI.alwaysOnTop,
      action: handleToggleAlwaysOnTop,
    }),

    screenshot: () => ({
      type: "item",
      icon: STATIC_ICONS.screenshot,
      label: dict.settings.cmenuUI.saveFrame,
      shortcut: getKeyDisplay(hotkeys.screenshot?.[0] || "KeyS"),
      action: handleTakeScreenshot,
    }),

    screenshots_gallery: () => ({
      type: "item",
      icon: STATIC_ICONS.screenshotsGallery,
      label: dict.screenshotsGallery.title,
      shortcut: getKeyDisplay(hotkeys.screenshotsGallery?.[0] || "Shift+KeyS"),
      action: () => {
        onShowScreenshots?.();
        handleClose();
      },
    }),

    media_info: () => ({
      type: "item",
      icon: STATIC_ICONS.mediaInfo,
      label: dict.settings.cmenuUI.fileInfo,
      shortcut: getKeyDisplay(hotkeys.fileInfo?.[0] || "KeyI"),
      action: () => {
        onShowMediaInfo();
        handleClose();
      },
    }),

    detailed_media_info: () => ({
      type: "item",
      icon: STATIC_ICONS.detailedMediaInfo,
      label: dict.settings.cmenuUI.mediaInfo,
      shortcut: getKeyDisplay(hotkeys.detailedMediaInfo?.[0] || "Shift+F10"),
      action: () => {
        onShowDetailedMediaInfo?.();
        handleClose();
      },
    }),

    presets: () => ({
      type: "submenu",
      icon: STATIC_ICONS.presets,
      label: dict.settings.cmenuUI.presets,
      children: [
        { type: "header" as const, label: dict.settings.cmenuUI.groupUserPresets },
        ...(userPresets.length > 0
          ? userPresets.map((p) => ({
              type: "item" as const,
              label: p.name,
              active: p.id === activePresetId,
              indicator: "dot" as const,
              action: () => handleApplyPreset(p),
            }))
          : [
              {
                type: "item" as const,
                label: dict.settings.cmenuUI.noPresets,
                disabled: true,
              },
            ]),
        { type: "header" as const, label: dict.settings.cmenuUI.groupBuiltinPresets },
        ...BUILT_IN_PRESETS.map((p) => ({
          type: "item" as const,
          label: dict.settings.presets.builtinPresets[p.id]?.name || p.name,
          active: p.id === activePresetId,
          indicator: "dot" as const,
          action: () => handleApplyPreset(p),
        })),
      ],
    }),

    time_position: () => ({
      type: "submenu",
      icon: STATIC_ICONS.timePosition,
      label: dict.settings.cmenuUI.timePos,
      children: [
        { type: "header" as const, label: dict.settings.cmenuUI.groupTimePos },
        ...TIME_POSITION_OPTIONS.map((posOption) => {
          const posLabel =
            posOption.id === "timeline_left"
              ? dict.settings.appearance.timePosLeft
              : posOption.id === "timeline_right"
              ? dict.settings.appearance.timePosRight
              : posOption.id === "volume_right"
              ? dict.settings.appearance.timePosSound
              : posOption.id === "toolbar_right"
              ? dict.settings.appearance.timePosToolbar
              : posOption.id === "timeline_floating_center"
              ? dict.settings.appearance.timePosCenter
              : "Titlebar";
          return {
            type: "item" as const,
            label: posLabel,
            active: currentTimePos === posOption.id,
            indicator: "dot" as const,
            action: () => handleSelectTimePosition(posOption.id, posLabel),
          };
        }),
      ],
    }),

    time_format: () => ({
      type: "submenu",
      icon: STATIC_ICONS.timeFormat,
      label: dict.settings.cmenuUI.timeFmt,
      children: [
        { type: "header" as const, label: dict.settings.cmenuUI.groupTimeFmt },
        ...TIME_FORMAT_OPTIONS.map((fmtOption) => {
          const fmtLabelMap: Record<string, string> = {
            elapsed_total: dict.settings.cmenuUI.fmtElapsedTotal,
            elapsed_remaining: dict.settings.cmenuUI.fmtElapsedRemaining,
            remaining_only: dict.settings.cmenuUI.fmtRemainingOnly,
            finish_time: dict.settings.cmenuUI.fmtFinishTime,
          };
          const fmtLabel = fmtLabelMap[fmtOption.id] || fmtOption.label;
          return {
            type: "item" as const,
            label: fmtLabel,
            active: timeFormat === fmtOption.id,
            indicator: "dot" as const,
            action: () => handleSelectTimeFormat(fmtOption.id, fmtLabel),
          };
        }),
      ],
    }),

    control_bar_style: () => {
      const isClassic = controlBarStyle !== "capsule";
      return {
        type: "submenu",
        id: "control_bar_style",
        icon: STATIC_ICONS.controlBarStyle,
        label: dict.settings.cmenuUI.barStyle,
        submenuClassName: "context-menu__submenu--style context-menu__submenu--has-nested",
        children: [
          { type: "header" as const, label: dict.settings.appearance.interfaceTheme },
          {
            type: "item" as const,
            label: "L-MPV",
            active: playerTheme === "lmpv",
            indicator: "dot" as const,
            action: () => handleSelectPlayerTheme("lmpv", "L-MPV"),
          },
          {
            type: "item" as const,
            label: "Liquid Glass",
            active: playerTheme === "glass",
            indicator: "dot" as const,
            action: () => handleSelectPlayerTheme("glass", "Liquid Glass"),
          },
          { type: "header" as const, label: dict.settings.cmenuUI.groupBarStyle },
          {
            type: "item" as const,
            label: "Capsule",
            active: !isClassic,
            indicator: "dot" as const,
            action: () => handleSelectControlBarStyle("capsule", "Capsule"),
          },
          {
            type: "submenu" as const,
            id: "classic_style",
            label: "Classic",
            active: isClassic,
            indicator: "dot" as const,
            action: () =>
              handleSelectControlBarStyle("modern", dict.settings.appearance.panelFloating),
            submenuClassName: "context-menu__submenu--classic-style",
            children: [
              {
                type: "item" as const,
                label: dict.settings.appearance.panelFloating,
                active: isClassic && classicStyle === "modern",
                indicator: "dot" as const,
                action: () =>
                  handleSelectControlBarStyle("modern", dict.settings.appearance.panelFloating),
              },
              {
                type: "item" as const,
                label: dict.settings.appearance.panelDocked,
                active: isClassic && classicStyle === "docked",
                indicator: "dot" as const,
                action: () =>
                  handleSelectControlBarStyle("docked", dict.settings.appearance.panelDocked),
              },
            ],
          },
        ],
      };
    },

    control_buttons_visibility: () => ({
      type: "submenu",
      icon: STATIC_ICONS.controlButtonsVisibility,
      label: dict.settings.cmenuUI.controlBtns,
      children: [
        { type: "header" as const, label: dict.settings.cmenuUI.groupControlBtns },
        ...CONTROL_BUTTON_ITEMS.map((btn) => {
          const btnLabelMap: Record<string, string> = {
            seekButtons: dict.settings.appearance.visSeekButtons,
            repeat: dict.settings.cmenuUI.repeat,
            shuffle: dict.settings.cmenuUI.shuffle,
            alwaysOnTop: dict.settings.cmenuUI.alwaysOnTop,
            info: dict.settings.cmenuUI.fileInfo,
            mediaInfo: dict.settings.cmenuUI.mediaInfo,
            visualizer: dict.settings.cmenuUI.visualizer,
            screenshot: dict.settings.cmenuUI.screenshot,
            playlist: dict.settings.cmenuUI.playlist,
            fullscreen: dict.settings.cmenuUI.fullscreen,
            skipOpening: dict.settings.cmenuUI.skipOpening,
            speed: dict.settings.appearance.visSpeed,
          };
          const localizedLabel = btnLabelMap[btn.id] || btn.id;
          const isChecked =
            visibleButtons[btn.id] !== undefined
              ? visibleButtons[btn.id]
              : btn.defaultChecked;
          return {
            type: "item" as const,
            label: localizedLabel,
            active: isChecked,
            indicator: "dot" as const,
            action: () => handleToggleControlButton(btn.id, localizedLabel, isChecked),
          };
        }),
      ],
    }),

    heatmap: () => ({
      type: "submenu",
      icon: STATIC_ICONS.heatmap,
      label: dict.settings.cmenuUI.heatmap,
      children: [
        {
          type: "item",
          label: heatmapConfig.enabled
            ? dict.settings.cmenuUI.heatmapOff
            : dict.settings.cmenuUI.heatmapOn,
          active: heatmapConfig.enabled,
          indicator: "dot",
          action: handleToggleHeatmap,
        },
        { type: "header", label: dict.settings.cmenuUI.groupHeatmapSource },
        {
          type: "item",
          label: dict.settings.appearance.heatmap?.sources?.audio || "Громкость звука",
          active: heatmapConfig.dataSource === "audio",
          indicator: "dot",
          action: () => handleSetHeatmapSource("audio"),
        },
        {
          type: "item",
          label: dict.settings.appearance.heatmap?.sources?.videoBitrate || "Битрейт видео",
          active: heatmapConfig.dataSource === "video_bitrate",
          indicator: "dot",
          action: () => handleSetHeatmapSource("video_bitrate"),
        },
        { type: "header", label: dict.settings.cmenuUI.groupHeatmapStyle },
        {
          type: "item",
          label: dict.settings.appearance.heatmap?.styles?.bars || "Столбики",
          active: heatmapConfig.style === "bars",
          indicator: "dot",
          action: () => handleSetHeatmapStyle("bars"),
        },
        {
          type: "item",
          label: dict.settings.appearance.heatmap?.styles?.spline || "Сплайн-рельеф",
          active: heatmapConfig.style === "spline",
          indicator: "dot",
          action: () => handleSetHeatmapStyle("spline"),
        },
        {
          type: "item",
          label: dict.settings.appearance.heatmap?.styles?.blocks || "Ступенчатые блоки",
          active: heatmapConfig.style === "blocks",
          indicator: "dot",
          action: () => handleSetHeatmapStyle("blocks"),
        },
      ],
    }),

    settings: () => ({
      type: "item",
      icon: STATIC_ICONS.settings,
      label: dict.settings.cmenuUI.settings,
      shortcut: "F2",
      action: () => {
        onShowSettings();
        handleClose();
      },
    }),
  };

  for (const entry of menuLayout) {
    if (entry.type === "divider") {
      rawItems.push({ type: "divider" });
    } else {
      const factory = factories[entry.id];
      if (factory) {
        const built = factory();
        if (!built.id) built.id = entry.id;
        rawItems.push(built);
        if (entry.id === "subtitle_track" && handleSelectShader) {
          rawItems.push({
            id: "video_menu",
            type: "submenu",
            icon: STATIC_ICONS.aspectRatio,
            label: dict.enhanced.videoMenu,
            info: "GPU adapter, hardware decoder, frame sync, HDR, color, aspect, and ICC settings.",
            submenuClassName: "context-menu__submenu--has-nested",
            children: [
              ...(handleSetGpuMode
                ? [
                    {
                      id: "video_gpu_adapter",
                      type: "submenu" as const,
                      label: dict.enhanced.gpuAdapter,
                      info: "Switch between Integrated GPU (power saving) and Dedicated GPU (4K HDR / Liquid Glass).",
                      children: [
                        { type: "header" as const, label: "GPU Selection" },
                        {
                          type: "item" as const,
                          label: "Smart Auto (Recommended)",
                          info: "Auto-selects dGPU for Liquid Glass / heavy workloads and iGPU for lightweight SDR.",
                          active: !gpuState || gpuState.mode === "smart",
                          indicator: "dot" as const,
                          action: () => handleSetGpuMode("smart"),
                        },
                        {
                          type: "item" as const,
                          label: "Prefer Integrated GPU (iGPU)",
                          info: "Saves battery and heat; best for 1080p SDR playback.",
                          active: gpuState?.mode === "igpu",
                          indicator: "dot" as const,
                          action: () => handleSetGpuMode("igpu"),
                        },
                        {
                          type: "item" as const,
                          label: "Prefer Dedicated GPU (dGPU)",
                          info: "Forces discrete GPU (high VRAM) for 4K 60fps, Dolby Vision, shaders, and Crystal Glass.",
                          active: gpuState?.mode === "dgpu",
                          indicator: "dot" as const,
                          action: () => handleSetGpuMode("dgpu"),
                        },
                        ...(gpuState && gpuState.adapters.length > 0
                          ? [
                              { type: "header" as const, label: "Detected Adapters" },
                              ...gpuState.adapters.map((g) => {
                                const vramLabel =
                                  g.dedicated_vram_mb >= 1024
                                    ? `${(g.dedicated_vram_mb / 1024).toFixed(1)} GB`
                                    : `${g.dedicated_vram_mb} MB`;
                                return {
                                  type: "item" as const,
                                  label: `${truncateMiddle(g.name, 28)} (${g.is_discrete ? "dGPU" : "iGPU"} · ${vramLabel})`,
                                  info: `${g.vendor_name} · ${vramLabel} dedicated VRAM · ${g.is_discrete ? "Discrete GPU" : "Integrated GPU"}`,
                                  active:
                                    gpuState.mode === "custom" &&
                                    gpuState.selected_adapter.toLowerCase() === g.name.toLowerCase(),
                                  indicator: "dot" as const,
                                  action: () => handleSetGpuMode("custom", g.name),
                                };
                              }),
                            ]
                          : []),
                        ...(gpuNeedsRestart && handleRestartForGpu
                          ? [
                              { type: "divider" as const },
                              {
                                type: "item" as const,
                                label: "Restart Player to Apply GPU",
                                info: "Relaunches L-MPV with the current file so the new DXGI adapter takes effect cleanly.",
                                action: handleRestartForGpu,
                              },
                            ]
                          : []),
                      ],
                    },
                  ]
                : []),
              ...(handleSetHwdec
                ? [
                    {
                      id: "video_decoder",
                      type: "submenu" as const,
                      label: dict.enhanced.decoderHwdec,
                      info: "Select hardware or software video decoder backend.",
                      children: [
                        { type: "header" as const, label: "Hardware Decoding" },
                        ...[
                          { id: "no", label: "Software (CPU)", info: "Decodes on CPU only. Highest compatibility, highest CPU load." },
                          { id: "auto-safe", label: "Auto-select (Safe)", info: "Automatically picks the safest working hardware decoder." },
                          { id: "auto-copy", label: "Auto-select (Copy-back)", info: "Hardware decode copied to RAM — best for heavy GLSL shaders and filters." },
                          { id: "nvdec", label: "NVDEC Hardware", info: "Direct NVIDIA GPU decoding. Zero-copy, fastest on RTX/GTX." },
                          { id: "nvdec-copy", label: "NVDEC Copy-back", info: "NVIDIA decoding copied back to RAM for full filter/shader compatibility." },
                          { id: "d3d11va", label: "D3D11VA Hardware", info: "Direct3D 11 native zero-copy decode. Works on AMD, Intel, and NVIDIA." },
                          { id: "d3d11va-copy", label: "D3D11VA Copy-back", info: "D3D11VA decode copied back to system RAM for filter compatibility." },
                          { id: "d3d12va-copy", label: "D3D12VA Copy-back", info: "Direct3D 12 video decode copied back to system RAM." },
                        ].map((opt) => ({
                          type: "item" as const,
                          label: opt.label,
                          info: opt.info,
                          active: (videoState?.hwdec || "auto-safe") === opt.id,
                          indicator: "dot" as const,
                          action: () => handleSetHwdec(opt.id, opt.label),
                        })),
                      ],
                    },
                  ]
                : []),
              ...(handleSetVideoSync
                ? [
                    {
                      id: "video_frame_sync",
                      type: "submenu" as const,
                      label: dict.enhanced.frameSyncMode,
                      info: "Controls how video frame timing aligns with audio and display refresh rate.",
                      children: [
                        { type: "header" as const, label: "Synchronization" },
                        ...[
                          { id: "audio", label: "Audio (Default)", info: "Locks video to the audio clock. Prevents A/V drift on high-load or 144 Hz setups." },
                          { id: "display-resample", label: "Display Resample", info: "Resamples audio to match monitor refresh rate. Smooth motion, heavier on iGPU." },
                          { id: "display-resample-vdrop", label: "Display Resample (vdrop)", info: "Same as Display Resample, but drops frames if display falls behind." },
                          { id: "display-tempo", label: "Display Tempo", info: "Adjusts audio tempo slightly without pitch change to match display cadence." },
                          { id: "desync", label: "Desync", info: "Uncouples video from audio timing (diagnostics/benchmarking only)." },
                        ].map((opt) => ({
                          type: "item" as const,
                          label: opt.label,
                          info: opt.info,
                          active: (videoState?.video_sync || "audio") === opt.id,
                          indicator: "dot" as const,
                          action: () => handleSetVideoSync(opt.id, opt.label),
                        })),
                      ],
                    },
                  ]
                : []),
              ...(handleSetHdrOption
                ? [
                    {
                      id: "video_hdr",
                      type: "submenu" as const,
                      label: dict.enhanced.hdrMenu,
                      info: "Controls how HDR and Dolby Vision videos display on your screen so colors never look washed out or too dark.",
                      children: [
                        {
                          type: "header" as const,
                          label: videoState?.display_hdr_enabled
                            ? "Detected: HDR Display (ON)"
                            : videoState?.display_hdr_supported
                            ? "Detected: HDR Monitor (Windows HDR Off)"
                            : "Detected: Standard SDR Display",
                        },
                        {
                          type: "item" as const,
                          label: "Auto-Match Display (Recommended)",
                          info: videoState?.display_hdr_enabled
                            ? "Your screen is in HDR mode — sends real HDR directly to preserve bright highlights and accurate colors."
                            : "Your screen is in SDR mode — converts HDR movies cleanly to normal brightness so colors look rich, not washed out.",
                          active:
                            videoState?.display_hdr_enabled
                              ? videoState?.target_colorspace_hint === "yes"
                              : videoState?.target_colorspace_hint === "no" &&
                                videoState?.tone_mapping === "bt.2390",
                          indicator: "check" as const,
                          action: () => {
                            if (videoState?.display_hdr_enabled) {
                              handleSetHdrOption("target-colorspace-hint", "yes", "HDR Mode: Native HDR");
                              handleSetHdrOption("tone-mapping", "auto", "Highlight Mapping: Smart Auto");
                            } else {
                              handleSetHdrOption("target-colorspace-hint", "no", "HDR Mode: SDR Conversion");
                              handleSetHdrOption("tone-mapping", "bt.2390", "Highlight Mapping: Balanced (BT.2390)");
                            }
                            handleSetHdrOption("hdr-compute-peak", "yes", "Adaptive Brightness");
                            handleSetHdrOption("gamut-mapping-mode", "perceptual", "Color Preservation: Natural");
                          },
                        },
                        ...(handleSetDvSafeMode
                          ? [
                              {
                                type: "item" as const,
                                label: "Dolby Vision Fix (Use HDR10 Layer)",
                                info: "Turn this ON only if a Dolby Vision video looks washed out, purple/green, or too dark. Plays its standard HDR10 color layer instead.",
                                active: videoState?.vo === "gpu",
                                indicator: "check" as const,
                                action: () => handleSetDvSafeMode(videoState?.vo !== "gpu"),
                              },
                            ]
                          : []),
                        {
                          type: "item" as const,
                          label: "Adaptive Brightness (Per Scene)",
                          info: "Checks how bright each scene is so dark scenes stay detailed and bright scenes do not look blown out. Recommended ON.",
                          active: videoState?.hdr_compute_peak === "yes",
                          indicator: "check" as const,
                          action: () =>
                            handleSetHdrOption(
                              "hdr-compute-peak",
                              videoState?.hdr_compute_peak === "yes" ? "no" : "yes",
                              "Adaptive Brightness"
                            ),
                        },
                        {
                          type: "item" as const,
                          label: "Send HDR Directly to Monitor",
                          info: "Turn ON only if your monitor supports HDR and HDR is enabled in Windows Display Settings. Turn OFF on regular SDR screens.",
                          active: videoState?.target_colorspace_hint === "yes",
                          indicator: "check" as const,
                          action: () =>
                            handleSetHdrOption(
                              "target-colorspace-hint",
                              videoState?.target_colorspace_hint === "yes" ? "no" : "yes",
                              "Send HDR Directly"
                            ),
                        },
                        { type: "header" as const, label: "How Bright Highlights Are Converted" },
                        ...(
                          [
                            ["auto", "Smart Auto", "Lets the player pick the best HDR-to-screen conversion automatically."],
                            ["bt.2390", "Balanced (Best for SDR)", "Official broadcast look — keeps shadows natural and bright highlights clear without washing out."],
                            ["spline", "Smooth Highlights", "Gentle transition on very bright areas like skies, sunlight, and explosions."],
                            ["hable", "Cinematic (Soft Contrast)", "Film-like softer look with slightly darker midtones."],
                            ["reinhard", "Brighter Midtones", "Lifts dim scenes so they look brighter, though very bright spots may look flatter."],
                            ["clip", "No Softening (Raw Clip)", "Cuts off brightness above your screen limit — sharpest contrast, but bright details may turn pure white."],
                          ] as const
                        ).map(([tm, title, desc]) => ({
                          type: "item" as const,
                          label: title,
                          info: desc,
                          active: (videoState?.tone_mapping || "auto") === tm,
                          indicator: "dot" as const,
                          action: () => handleSetHdrOption("tone-mapping", tm, title),
                        })),
                        { type: "header" as const, label: "Screen Brightness Curve" },
                        ...(
                          [
                            ["auto", "Auto (Recommended)", "Matches your display automatically."],
                            ["srgb", "Standard PC Monitor", "Use for most desktop monitors and laptops."],
                            ["bt.1886", "Dark-Room TV", "Slightly deeper blacks designed for dim rooms and TVs."],
                            ["pq", "HDR10 Output", "Force HDR10 brightness curve (only for HDR screens)."],
                            ["hlg", "Broadcast HDR (HLG)", "Used by live HDR TV broadcasts and some cameras."],
                          ] as const
                        ).map(([trc, title, desc]) => ({
                          type: "item" as const,
                          label: title,
                          info: desc,
                          active: (videoState?.target_trc || "auto") === trc,
                          indicator: "dot" as const,
                          action: () => handleSetHdrOption("target-trc", trc, title),
                        })),
                        { type: "header" as const, label: "Screen Brightness Limit" },
                        ...(
                          [
                            ["auto", "Auto", "Detects brightness limit automatically."],
                            ["100", "Standard SDR (100 nits)", "Classic dark-room TV brightness."],
                            ["203", "Bright SDR / Office (203 nits)", "Best default for most modern laptops and bright rooms."],
                            ["400", "Entry HDR (400 nits)", "Matches DisplayHDR 400 monitors."],
                            ["1000", "High-End HDR / OLED (1000 nits)", "Matches bright Mini-LED or OLED HDR displays."],
                          ] as const
                        ).map(([pk, title, desc]) => ({
                          type: "item" as const,
                          label: title,
                          info: desc,
                          active: (videoState?.target_peak || "auto") === pk,
                          indicator: "dot" as const,
                          action: () => handleSetHdrOption("target-peak", pk, title),
                        })),
                        { type: "header" as const, label: "Color Preservation Style" },
                        ...(
                          [
                            ["perceptual", "Natural Colors (Recommended)", "Gently scales very vivid HDR colors so skin tones and details look accurate."],
                            ["relative", "True-to-Source", "Keeps exact color accuracy and only trims colors your screen cannot show."],
                            ["saturation", "Punchy / Vivid", "Keeps stronger color saturation at the cost of slight hue shifts."],
                            ["desaturate", "Soft / Avoid Clipping", "Lowers vividness slightly so bright colors never lose texture."],
                            ["clip", "Unchanged (Raw)", "Passes colors as-is; ultra-bright reds/greens may look blocky."],
                          ] as const
                        ).map(([gm, title, desc]) => ({
                          type: "item" as const,
                          label: title,
                          info: desc,
                          active: (videoState?.gamut_mapping_mode || "perceptual") === gm,
                          indicator: "dot" as const,
                          action: () => handleSetHdrOption("gamut-mapping-mode", gm, title),
                        })),
                      ],
                    },
                  ]
                : []),
              ...(handleSetVideoProperty
                ? [
                    {
                      id: "video_color",
                      type: "submenu" as const,
                      label: dict.enhanced.colorMenu,
                      info: "Adjust brightness, contrast, saturation, gamma, and hue.",
                      children: [
                        { type: "header" as const, label: "Color Controls" },
                        {
                          type: "item" as const,
                          label: "Reset All Color",
                          info: "Resets brightness, contrast, saturation, gamma, and hue to 0.",
                          action: () => {
                            handleSetVideoProperty("brightness", "0", "Brightness 0");
                            handleSetVideoProperty("contrast", "0", "Contrast 0");
                            handleSetVideoProperty("saturation", "0", "Saturation 0");
                            handleSetVideoProperty("gamma", "0", "Gamma 0");
                            handleSetVideoProperty("hue", "0", "Hue 0");
                          },
                        },
                        { type: "divider" as const },
                        {
                          type: "item" as const,
                          label: `Brightness +5 (${Math.round(videoState?.brightness ?? 0)})`,
                          info: "Increases video brightness by +5.",
                          action: () => handleSetVideoProperty("brightness", String(Math.min(100, Math.round((videoState?.brightness ?? 0) + 5))), "Brightness +5"),
                        },
                        {
                          type: "item" as const,
                          label: `Brightness -5 (${Math.round(videoState?.brightness ?? 0)})`,
                          info: "Decreases video brightness by -5.",
                          action: () => handleSetVideoProperty("brightness", String(Math.max(-100, Math.round((videoState?.brightness ?? 0) - 5))), "Brightness -5"),
                        },
                        {
                          type: "item" as const,
                          label: `Contrast +5 (${Math.round(videoState?.contrast ?? 0)})`,
                          info: "Increases image contrast by +5.",
                          action: () => handleSetVideoProperty("contrast", String(Math.min(100, Math.round((videoState?.contrast ?? 0) + 5))), "Contrast +5"),
                        },
                        {
                          type: "item" as const,
                          label: `Contrast -5 (${Math.round(videoState?.contrast ?? 0)})`,
                          info: "Decreases image contrast by -5.",
                          action: () => handleSetVideoProperty("contrast", String(Math.max(-100, Math.round((videoState?.contrast ?? 0) - 5))), "Contrast -5"),
                        },
                        {
                          type: "item" as const,
                          label: `Saturation +5 (${Math.round(videoState?.saturation ?? 0)})`,
                          info: "Boosts color saturation by +5.",
                          action: () => handleSetVideoProperty("saturation", String(Math.min(100, Math.round((videoState?.saturation ?? 0) + 5))), "Saturation +5"),
                        },
                        {
                          type: "item" as const,
                          label: `Saturation -5 (${Math.round(videoState?.saturation ?? 0)})`,
                          info: "Reduces color saturation by -5.",
                          action: () => handleSetVideoProperty("saturation", String(Math.max(-100, Math.round((videoState?.saturation ?? 0) - 5))), "Saturation -5"),
                        },
                        {
                          type: "item" as const,
                          label: `Gamma +5 (${Math.round(videoState?.gamma ?? 0)})`,
                          info: "Lifts midtones by +5.",
                          action: () => handleSetVideoProperty("gamma", String(Math.min(100, Math.round((videoState?.gamma ?? 0) + 5))), "Gamma +5"),
                        },
                        {
                          type: "item" as const,
                          label: `Gamma -5 (${Math.round(videoState?.gamma ?? 0)})`,
                          info: "Deepens midtones by -5.",
                          action: () => handleSetVideoProperty("gamma", String(Math.max(-100, Math.round((videoState?.gamma ?? 0) - 5))), "Gamma -5"),
                        },
                      ],
                    },
                    {
                      id: "video_aspect_override",
                      type: "submenu" as const,
                      label: dict.enhanced.aspectOverride,
                      info: "Force a specific display aspect ratio (16:9, 2.39:1, IMAX 1.43:1, etc.).",
                      children: [
                        { type: "header" as const, label: "Aspect Ratio" },
                        ...[
                          { id: "-1", label: "Auto (Container)", info: "Use the file's original aspect ratio." },
                          { id: "16:9", label: "16:9 (Widescreen)", info: "Force standard HD/UHD 1.78:1." },
                          { id: "16:10", label: "16:10", info: "Force 1.60:1 laptop display ratio." },
                          { id: "4:3", label: "4:3 (Classic)", info: "Force standard classic 1.33:1." },
                          { id: "2.39:1", label: "2.39:1 (Scope)", info: "Force cinema anamorphic scope." },
                          { id: "1.90:1", label: "1.90:1 (IMAX Digital)", info: "Force IMAX Digital aspect ratio." },
                          { id: "1.43:1", label: "1.43:1 (IMAX GT)", info: "Force full IMAX GT 70mm aspect ratio." },
                        ].map((ar) => ({
                          type: "item" as const,
                          label: ar.label,
                          info: ar.info,
                          active: (videoState?.video_aspect_override || "-1") === ar.id,
                          indicator: "dot" as const,
                          action: () => handleSetVideoProperty("video-aspect-override", ar.id, `Aspect: ${ar.label}`),
                        })),
                      ],
                    },
                    {
                      type: "item" as const,
                      label: dict.enhanced.autoIccProfile,
                      info: "Automatically loads your monitor's Windows ICC color profile for accurate color reproduction.",
                      active: videoState?.icc_profile_auto === "yes",
                      indicator: "check" as const,
                      action: () =>
                        handleSetVideoProperty(
                          "icc-profile-auto",
                          videoState?.icc_profile_auto === "yes" ? "no" : "yes",
                          "Auto ICC Profile"
                        ),
                    },
                    ...(handleSetYtdlQuality && videoState?.is_stream
                      ? [
                          {
                            id: "video_stream_quality",
                            type: "submenu" as const,
                            label: dict.enhanced.streamQuality,
                            info: "Sets real-time max resolution for YouTube / yt-dlp streams and reloads at current timestamp.",
                            children: [
                              { type: "header" as const, label: "YouTube / Stream Resolution" },
                              ...[
                                { h: 0, label: "Auto (Best Available)", info: "Uses highest available resolution and audio." },
                                { h: 2160, label: "2160p (4K UHD)", info: "Caps stream at 4K (3840x2160)." },
                                { h: 1440, label: "1440p (2K QHD)", info: "Caps stream at 1440p (2560x1440)." },
                                { h: 1080, label: "1080p (Full HD)", info: "Caps stream at 1080p (1920x1080)." },
                                { h: 720, label: "720p (HD)", info: "Caps stream at 720p (1280x720)." },
                                { h: 480, label: "480p (SD)", info: "Caps stream at 480p." },
                                { h: 360, label: "360p (Data Saver)", info: "Caps stream at 360p for low bandwidth." },
                              ].map((q) => {
                                const fmt = videoState?.ytdl_format || "";
                                const isActive =
                                  q.h === 0
                                    ? !fmt.includes("height<=")
                                    : fmt.includes(`height<=${q.h}`);
                                return {
                                  type: "item" as const,
                                  label: q.label,
                                  info: q.info,
                                  active: isActive,
                                  indicator: "dot" as const,
                                  action: () => handleSetYtdlQuality(q.h, q.label),
                                };
                              }),
                            ],
                          },
                        ]
                      : []),
                    ...(videoState && videoState.edition_count > 1
                      ? (() => {
                          const titles = videoState.edition_titles || [];
                          const looksLikeRes = titles.some((t) => /\b(144|240|360|480|720|1080|1440|2160|4320)p\b/i.test(t));
                          return [
                            {
                              id: "video_editions",
                              type: "submenu" as const,
                              label: looksLikeRes ? dict.enhanced.qualityEditions : dict.enhanced.editions,
                              info: looksLikeRes
                                ? "Live stream resolutions / formats reported by yt-dlp for this video."
                                : "Switch between embedded MKV editions (e.g. Theatrical vs Director's Cut).",
                              children: Array.from({ length: videoState.edition_count }, (_, idx) => {
                                const title = titles[idx] || `Edition ${idx + 1}`;
                                return {
                                  type: "item" as const,
                                  label: truncateMiddle(title, 34),
                                  info: title,
                                  active: videoState.edition === idx,
                                  indicator: "dot" as const,
                                  action: () => handleSetVideoProperty("edition", String(idx), title),
                                };
                              }),
                            },
                          ];
                        })()
                      : []),
                  ]
                : []),
            ],
          });

          const ANIME4K_CHAINS: Array<{ label: string; info: string; chain: string[] }> = [
            { label: "Mode A (HQ)", info: "Best for 1080p anime with blur/compression (Clamp + Restore VL + Upscale VL + AutoDownscale + Upscale M).", chain: ["Anime4K_Clamp_Highlights.glsl", "Anime4K_Restore_CNN_VL.glsl", "Anime4K_Upscale_CNN_x2_VL.glsl", "Anime4K_AutoDownscalePre_x2.glsl", "Anime4K_AutoDownscalePre_x4.glsl", "Anime4K_Upscale_CNN_x2_M.glsl"] },
            { label: "Mode B (HQ)", info: "Best for 720p anime with ringing/aliasing (Clamp + Restore Soft VL + Upscale VL + AutoDownscale + Upscale M).", chain: ["Anime4K_Clamp_Highlights.glsl", "Anime4K_Restore_CNN_Soft_VL.glsl", "Anime4K_Upscale_CNN_x2_VL.glsl", "Anime4K_AutoDownscalePre_x2.glsl", "Anime4K_AutoDownscalePre_x4.glsl", "Anime4K_Upscale_CNN_x2_M.glsl"] },
            { label: "Mode C (HQ)", info: "Best for clean 1080p anime (Clamp + Upscale Denoise VL + AutoDownscale + Upscale M).", chain: ["Anime4K_Clamp_Highlights.glsl", "Anime4K_Upscale_Denoise_CNN_x2_VL.glsl", "Anime4K_AutoDownscalePre_x2.glsl", "Anime4K_AutoDownscalePre_x4.glsl", "Anime4K_Upscale_CNN_x2_M.glsl"] },
            { label: "Mode A+A (HQ)", info: "Extra strong restoration for heavily degraded 1080p anime (2× Restore CNN).", chain: ["Anime4K_Clamp_Highlights.glsl", "Anime4K_Restore_CNN_VL.glsl", "Anime4K_Upscale_CNN_x2_VL.glsl", "Anime4K_Restore_CNN_M.glsl", "Anime4K_AutoDownscalePre_x2.glsl", "Anime4K_AutoDownscalePre_x4.glsl", "Anime4K_Upscale_CNN_x2_M.glsl"] },
            { label: "Mode B+B (HQ)", info: "Extra strong soft restoration for low-res 480p/720p anime.", chain: ["Anime4K_Clamp_Highlights.glsl", "Anime4K_Restore_CNN_Soft_VL.glsl", "Anime4K_Upscale_CNN_x2_VL.glsl", "Anime4K_AutoDownscalePre_x2.glsl", "Anime4K_AutoDownscalePre_x4.glsl", "Anime4K_Restore_CNN_Soft_M.glsl", "Anime4K_Upscale_CNN_x2_M.glsl"] },
            { label: "Mode C+A (HQ)", info: "Clean denoise upscale followed by secondary CNN restoration pass.", chain: ["Anime4K_Clamp_Highlights.glsl", "Anime4K_Upscale_Denoise_CNN_x2_VL.glsl", "Anime4K_AutoDownscalePre_x2.glsl", "Anime4K_AutoDownscalePre_x4.glsl", "Anime4K_Restore_CNN_M.glsl", "Anime4K_Upscale_CNN_x2_M.glsl"] },
            { label: "Mode A (Fast)", info: "Lighter Mode A chain for lower GPU load / laptops.", chain: ["Anime4K_Clamp_Highlights.glsl", "Anime4K_Restore_CNN_M.glsl", "Anime4K_Upscale_CNN_x2_M.glsl", "Anime4K_AutoDownscalePre_x2.glsl", "Anime4K_AutoDownscalePre_x4.glsl", "Anime4K_Upscale_CNN_x2_S.glsl"] },
            { label: "Mode B (Fast)", info: "Lighter Mode B chain for 720p anime on lower GPU load.", chain: ["Anime4K_Clamp_Highlights.glsl", "Anime4K_Restore_CNN_Soft_M.glsl", "Anime4K_Upscale_CNN_x2_M.glsl", "Anime4K_AutoDownscalePre_x2.glsl", "Anime4K_AutoDownscalePre_x4.glsl", "Anime4K_Upscale_CNN_x2_S.glsl"] },
            { label: "Mode C (Fast)", info: "Lighter Mode C chain for clean anime.", chain: ["Anime4K_Clamp_Highlights.glsl", "Anime4K_Upscale_Denoise_CNN_x2_M.glsl", "Anime4K_AutoDownscalePre_x2.glsl", "Anime4K_AutoDownscalePre_x4.glsl", "Anime4K_Upscale_CNN_x2_S.glsl"] },
            { label: "A4K-DTDD", info: "Classic Darken + Thin + Deblur + Upscale DTD pipeline.", chain: ["Anime4K_Clamp_Highlights.glsl", "Anime4K_Darken_Fast.glsl", "Anime4K_Thin_Fast.glsl", "Anime4K_Upscale_DTD_x2.glsl"] },
          ];

          const QUICK_PRESETS = [
            { rel: "FSRCNNX_x2_8_0_4_1.glsl", label: "FSRCNNX 8-0-4-1 (Fast HD)", info: "Fast neural luma upscaler for live-action HD content." },
            { rel: "FSRCNNX_x2_16_0_4_1.glsl", label: "FSRCNNX 16-0-4-1 (Quality)", info: "Higher quality neural luma upscaler (best on dGPU)." },
            { rel: "ArtCNN/ArtCNN_C4F32.glsl", label: "ArtCNN C4F32 (Balanced)", info: "Balanced modern CNN upscaler for anime and sharp animation." },
            { rel: "ArtCNN/ArtCNN_C4F16_DN.glsl", label: "ArtCNN C4F16 DN (Denoise)", info: "Fast CNN upscaler with built-in denoising." },
            { rel: "adaptive_sharpen_RT.glsl", label: "Adaptive Sharpen", info: "Subtle edge-aware sharpening without harsh halos." },
            { rel: "hdeband.glsl", label: "HDeband", info: "Shader-based banding reduction for compressed gradients." },
          ];
          const quickItems = QUICK_PRESETS.map((qp) => {
            const match = shaders.find((s) => s.rel_path === qp.rel);
            if (!match) return null;
            return {
              type: "item" as const,
              label: qp.label,
              title: match.rel_path,
              info: qp.info,
              active: activeShader === match.abs_path,
              indicator: "dot" as const,
              action: () => handleSelectShader(match.abs_path, qp.label),
            };
          }).filter((x): x is NonNullable<typeof x> => x !== null);

          const categorySubmenus = ["Anime4K", "FSRCNNX", "ArtCNN", "CuNNy", "Custom"]
            .map((cat) => {
              const items = shaders.filter((s) => s.category === cat);
              if (items.length === 0) return null;
              return {
                type: "submenu" as const,
                label: cat,
                info: `Individual .glsl / .hook shaders in the ${cat} folder.`,
                children: items.map((s) => ({
                  type: "item" as const,
                  label: truncateMiddle(s.label, 34),
                  title: s.rel_path,
                  info: `Shader: ${s.rel_path}`,
                  active: activeShader === s.abs_path,
                  indicator: "dot" as const,
                  action: () => handleSelectShader(s.abs_path, s.label),
                })),
              };
            })
            .filter((x): x is NonNullable<typeof x> => x !== null);

          rawItems.push({
            id: "video_fx_menu",
            type: "submenu",
            icon: STATIC_ICONS.film,
            label: dict.enhanced.videoFxMenu,
            info: "GLSL shader chains (Anime4K, FSRCNNX, ArtCNN, CuNNy), deinterlace, deband, and interpolation.",
            submenuClassName: "context-menu__submenu--has-nested",
            children: [
              { type: "header" as const, label: dict.enhanced.shadersHeader },
              {
                type: "item" as const,
                label: dict.enhanced.disableAllShaders,
                info: "Clears all user GLSL shaders (preserves Liquid Glass shader if enabled).",
                active: !activeShader,
                indicator: "check" as const,
                action: () => handleSelectShader("", "Off"),
              },
              ...(handleImportShaders
                ? [
                    {
                      type: "item" as const,
                      icon: STATIC_ICONS.openFileSub,
                      iconMotion: "morph" as const,
                      label: dict.enhanced.importShaders,
                      info: "Copies .glsl / .hook shader files into config/shaders/Custom.",
                      action: handleImportShaders,
                    },
                  ]
                : []),
              ...(handleSelectShaderChain
                ? [
                    {
                      id: "video_fx_anime4k_chains",
                      type: "submenu" as const,
                      label: dict.enhanced.anime4kPresets,
                      info: "Official multi-shader Anime4K Mode A/B/C pipelines (HQ & Fast).",
                      children: ANIME4K_CHAINS.map((preset) => ({
                        type: "item" as const,
                        label: preset.label,
                        info: preset.info,
                        action: () => handleSelectShaderChain(preset.chain, `Anime4K ${preset.label}`),
                      })),
                    },
                  ]
                : []),
              ...(quickItems.length > 0
                ? [{ type: "header" as const, label: dict.enhanced.recommendedHeader }, ...quickItems]
                : []),
              ...categorySubmenus,
              ...(handleSetVideoProperty
                ? [
                    { type: "header" as const, label: dict.enhanced.filtersHeader },
                    {
                      type: "item" as const,
                      label: dict.enhanced.toggleDeinterlace,
                      info: "Removes combing artifacts on interlaced TV/DVD video (1080i / 480i).",
                      active: videoState?.deinterlace === "yes",
                      indicator: "check" as const,
                      action: () =>
                        handleSetVideoProperty(
                          "deinterlace",
                          videoState?.deinterlace === "yes" ? "no" : "yes",
                          "Deinterlace"
                        ),
                    },
                    {
                      type: "item" as const,
                      label: dict.enhanced.toggleDeband,
                      info: "Smooths color banding in dark skies and gradients.",
                      active: videoState?.deband === "yes",
                      indicator: "check" as const,
                      action: () =>
                        handleSetVideoProperty(
                          "deband",
                          videoState?.deband === "yes" ? "no" : "yes",
                          "Deband"
                        ),
                    },
                    {
                      type: "item" as const,
                      label: dict.enhanced.toggleInterpolation,
                      info: "Smooths frame cadence against monitor refresh rate (adds GPU load).",
                      active: videoState?.interpolation === "yes",
                      indicator: "check" as const,
                      action: () =>
                        handleSetVideoProperty(
                          "interpolation",
                          videoState?.interpolation === "yes" ? "no" : "yes",
                          "Interpolation"
                        ),
                    },
                  ]
                : []),
            ],
          });
        }
        if (entry.id === "settings" && (handleCopyFilePath || handleCopyVideoMetadata || handleQuitApp)) {
          rawItems.push({
            id: "tools_menu",
            type: "submenu",
            icon: STATIC_ICONS.presets,
            label: dict.enhanced.toolsMenu,
            info: "Quick utilities: copy file path, copy metadata, and save-position quit.",
            children: [
              ...(handleCopyFilePath
                ? [
                    {
                      type: "item" as const,
                      label: dict.enhanced.copyFilePath,
                      info: "Copies the current media file path or URL to clipboard.",
                      action: handleCopyFilePath,
                    },
                  ]
                : []),
              ...(handleCopyVideoMetadata
                ? [
                    {
                      type: "item" as const,
                      label: dict.enhanced.copyVideoMetadata,
                      info: "Copies a concise summary of resolution, codec, FPS, and audio to clipboard.",
                      action: handleCopyVideoMetadata,
                    },
                  ]
                : []),
              ...(handleQuitApp
                ? [
                    { type: "divider" as const },
                    {
                      type: "item" as const,
                      label: dict.enhanced.quitSavePosition,
                      shortcut: "Q",
                      info: "Saves current playback timestamp and exits L-MPV.",
                      action: handleQuitApp,
                    },
                  ]
                : []),
            ],
          });
        }
      }
    }
  }

  return normalizeMenuItems(rawItems);
}
