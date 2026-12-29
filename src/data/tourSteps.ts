export const TOUR_VERSION = "1.1.0";
export const TOUR_STORAGE_KEY = "l-mpv-last-seen-tour-version";
export const TOUR_REPLAY_EVENT = "l-mpv-replay-tour";

export type TourStepIcon =
  | "sparkles"
  | "audio"
  | "layers"
  | "monitor"
  | "wand"
  | "sliders"
  | "terminal";

export interface TourStep {
  id: string;
  badge: string;
  title: string;
  summary: string;
  highlights: string[];
  icon: TourStepIcon;
  tip?: string;
}

export function normalizeTourVersion(version: string): string {
  const cleaned = version.trim().replace(/^[vV]/, "");
  return cleaned || TOUR_VERSION;
}

export function getTourVideoUrl(version: string): string {
  const normalized = normalizeTourVersion(version);
  return `https://github.com/vamsihyperion/L-MPV-Enhanced/releases/download/v${normalized}/whats-new-v${normalized}.mp4`;
}

export const TOUR_STEPS: TourStep[] = [
  {
    id: "welcome",
    badge: "What's New in v1.1.0",
    title: "Welcome to L-MPV Enhanced",
    summary:
      "A focused release that trims extra clicks from playback menus, adds Windows display auto-detection for HDR, and keeps updates and launching snappy.",
    highlights: [
      "Take a quick 7-step walkthrough of what changed in v1.1.0.",
      "Switch to the Watch Video tab anytime for a visual recap.",
      "Replay this tour later from Settings → System.",
    ],
    icon: "sparkles",
    tip: "Use Left / Right arrow keys to move between steps, or Esc to close.",
  },
  {
    id: "audio-menu",
    badge: "Audio",
    title: "Audio Track Menu Direct Open & Auto-Close",
    summary:
      "Switching audio tracks is faster and cleaner with zero stuck popovers.",
    highlights: [
      "Clicking the audio button opens the track list directly instead of an extra wrapper step.",
      "Picking a track or clicking outside closes the menu automatically.",
      "Keyboard shortcuts and mouse clicks stay in sync with the active track.",
    ],
    icon: "audio",
  },
  {
    id: "flat-menus",
    badge: "Menus",
    title: "Flattened Single-Level Video & Video FX Menus",
    summary:
      "No more hunting through nested submenus during playback.",
    highlights: [
      "Video and Video FX controls now sit in clean single-level menus.",
      "Aspect, rotation, zoom, shaders, and FX toggles are one click away.",
      "Less hover juggling on trackpads and high-DPI displays.",
    ],
    icon: "layers",
  },
  {
    id: "video-hdr",
    badge: "HDR & Display",
    title: "Video / HDR Settings & Windows Display Auto-Detect",
    summary:
      "HDR tone-mapping and playback defaults now match the monitor you are actually watching on.",
    highlights: [
      "Reads your active Windows display capabilities automatically.",
      "Tune tone mapping, contrast recovery, dither depth, and debanding in one place.",
      "Smoothly adapts when moving the player between SDR and HDR screens.",
    ],
    icon: "monitor",
  },
  {
    id: "glsl-anime4k",
    badge: "Shaders",
    title: "GLSL Shaders & Anime4K Presets",
    summary:
      "Real-time GPU upscaling and sharpening presets are ready out of the box.",
    highlights: [
      "Apply GLSL shaders and Anime4K presets directly without editing mpv.conf.",
      "Toggle or swap presets live while a video is playing.",
      "Pairs cleanly with hardware decoding for low overhead.",
    ],
    icon: "wand",
  },
  {
    id: "scrollbars-audio-gain",
    badge: "Polish & Stability",
    title: "Visible Scrollbars & Audio Gain Stability",
    summary:
      "Everyday ergonomics and loudness consistency got a reliability pass.",
    highlights: [
      "Long lists in menus and settings now show clear, visible scrollbars.",
      "Audio gain stays stable across seeks, track switches, and volume changes.",
      "Prevents sudden clipping or unexpected jumps when boosting quiet media.",
    ],
    icon: "sliders",
  },
  {
    id: "cli-updates",
    badge: "Launcher & Updates",
    title: "CLI Launcher & Startup / Critical Updates",
    summary:
      "Launch faster from terminals and stay protected with clearer update checks.",
    highlights: [
      "Improved CLI launcher handling for files, playlists, and deep links.",
      "Startup update checks run quietly without blocking playback.",
      "Critical updates surface immediately so you do not miss important fixes.",
    ],
    icon: "terminal",
    tip: "You can reopen this tour anytime via Settings → System → Replay What's New Tour.",
  },
];
