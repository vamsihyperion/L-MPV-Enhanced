export const TOUR_VERSION = "1.2.1";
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

export const TOUR_STEPS: TourStep[] = [
  {
    id: "welcome",
    badge: "What's New in v1.2.0",
    title: "Welcome to L-MPV Enhanced",
    summary:
      "System-wide Picture-in-Picture miniplayer, single-line synced lyrics, unclipped audio codec badges, and a redesigned Settings scrollbar.",
    highlights: [
      "Take a quick 7-step walkthrough of what changed in v1.2.0.",
      "Everything runs smoothly offline inside the player.",
      "Replay this tour later from Settings → System.",
    ],
    icon: "sparkles",
    tip: "Use Left / Right arrow keys to move between steps, or Esc to close.",
  },
  {
    id: "pip-mode",
    badge: "Picture-in-Picture",
    title: "System-Wide PiP Miniplayer",
    summary:
      "Keep videos floating on top of every Windows app in a compact YouTube-style 16:9 corner player.",
    highlights: [
      "Click the PiP button in the bottom bar (next to Fullscreen) or titlebar, or press Alt+P.",
      "Drag anywhere across monitors, double-click to expand, and use hover controls for Prev / Play-Pause / Next / Mute.",
      "Cleanly restores your previous window size, position, maximized, and always-on-top state on exit.",
    ],
    icon: "layers",
  },
  {
    id: "lyrics-overlay",
    badge: "Lyrics",
    title: "Single-Line Synced Lyrics Overlay",
    summary:
      "Clean stock-mpv style bold white outlined lyrics centered neatly above the control bar.",
    highlights: [
      "Automatically loads sidecar .lrc files (case-insensitive match) or embedded lyrics tags via Lofty.",
      "Full Unicode support for Tamil, Telugu, Hindi, CJK, Cyrillic, and English.",
      "Shows only the active timestamped line so album artwork stays completely unobstructed.",
    ],
    icon: "audio",
    tip: "Press L anytime during playback to toggle lyrics on or off.",
  },
  {
    id: "codec-badges",
    badge: "Bottom Bar",
    title: "Never-Clipped Responsive Audio Codec Badges",
    summary:
      "AAC, FLAC, Dolby, and DTS logos stay sharp and fully visible even when resizing to narrow windows.",
    highlights: [
      "Audio codec badges are protected from fixed square-button clipping in Modern and Docked bars.",
      "Optional text labels collapse gracefully at narrow widths before badges ever shrink.",
      "Works seamlessly alongside the direct-open, auto-closing audio track selector.",
    ],
    icon: "sliders",
  },
  {
    id: "settings-scrollbar",
    badge: "Settings UI",
    title: "Custom Overlay Scrollbar & Wider Tabs",
    summary:
      "Replaced the broken native WebView2 scrollbar with a smooth draggable overlay scrollbar across every preset and mode.",
    highlights: [
      "Automatically tracks expanding and collapsing nested accordions (e.g. Visualization → Heatmap).",
      "Wider modal (920px) and sidebar layouts keep all tab names on one line with crisp hover states.",
      "Fixed descender clipping on tab labels like Upscaling, Keybindings, and System.",
    ],
    icon: "wand",
  },
  {
    id: "video-hdr-presets",
    badge: "HDR & Presets",
    title: "Video / HDR Controls & Preset Fixes",
    summary:
      "More control over playback rendering, shader imports, and built-in presets in full English.",
    highlights: [
      "Dedicated Deinterlace Mode selector (no / auto / yes) and working native GLSL shader file picker.",
      "MediaInfo now reports full multi-shader chain status.",
      "All 12 control bar preference toggles enabled across built-in presets, plus English import/export dialogs.",
    ],
    icon: "monitor",
  },
  {
    id: "community-updates",
    badge: "Community & Updates",
    title: "Community Links & Automated Releases",
    summary:
      "Stay connected with updates, builds, and feedback directly from the Settings footer.",
    highlights: [
      "Direct GitHub, Telegram (t.me/vaathimpv), and Reddit (r/LMPVEnhanced) buttons in the Settings footer.",
      "Live Downloads & Star History charts added to the repository README.",
      "Every new GitHub release automatically publishes to both Telegram and r/LMPVEnhanced.",
    ],
    icon: "terminal",
    tip: "Reopen this walkthrough anytime via Settings → System → Replay What's New Tour.",
  },
];
