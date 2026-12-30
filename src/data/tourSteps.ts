export const TOUR_VERSION = "1.2.3";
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

/**
 * Generates the in-app What's New tour using the live app version
 * so the badge and text never go out of sync with the actual build.
 * Keep copy in plain, simple English — no technical or coding terms.
 */
export function buildTourSteps(version: string): TourStep[] {
  const v = normalizeTourVersion(version);
  return [
    {
      id: "welcome",
      badge: `What's New in v${v}`,
      title: "Welcome to L-MPV Enhanced",
      summary:
        "Clearer audio logos, simple picture and color controls, custom keyboard shortcuts, and smoother window resizing.",
      highlights: [
        `Take a quick 7-step tour of what's new in v${v}.`,
        "Everything works smoothly offline right inside the player.",
        "You can replay this tour anytime from Settings → System.",
      ],
      icon: "sparkles",
      tip: "Use the Left / Right arrow keys to move between steps, or Esc to close.",
    },
    {
      id: "audio-badges",
      badge: "Sound Logos",
      title: "Sharper & More Accurate Audio Logos",
      summary:
        "See the exact sound format playing — including Dolby Atmos, TrueHD, DTS-HD Master Audio, and standard DTS.",
      highlights: [
        "Different sound formats now show their own official, easy-to-read logos.",
        "Audio logos stay visible and never get cut off, even in smaller windows.",
        "Click the audio button to open the track menu directly, and it closes automatically after picking a track.",
      ],
      icon: "audio",
    },
    {
      id: "picture-color",
      badge: "Picture & Color",
      title: "Easy Brightness, Contrast & Color Controls",
      summary:
        "Fine-tune how your videos look right from Settings → Video / HDR with live preview.",
      highlights: [
        "Adjust Brightness, Contrast, Exposure, Saturation, Hue, and Sharpness with smooth sliders and − / + buttons.",
        "Try one-click looks: Default, Cinema, Vivid, and Night.",
        "Hit Reset next to any slider or Reset All to return to normal immediately.",
      ],
      icon: "sliders",
    },
    {
      id: "shortcuts",
      badge: "Shortcuts",
      title: "Picture Keys & Custom Shortcuts",
      summary:
        "Control picture levels quickly from your keyboard, or create your own shortcut actions.",
      highlights: [
        "Press 1 / 2 for Contrast, 3 / 4 for Brightness, 5 / 6 for Exposure, and 7 / 8 for Saturation.",
        "Press Alt + Backspace anytime to reset all picture and color levels.",
        "In Settings → Keybindings, you can add your own custom actions and import or export your shortcut list.",
      ],
      icon: "terminal",
    },
    {
      id: "precision-volume",
      badge: "Volume",
      title: "Fine Volume Control",
      summary:
        "Dial in the exact loudness you want without overshooting.",
      highlights: [
        "Use the − and + buttons beside the volume slider for small 1% steps (hold Shift for 5% steps).",
        "Click the volume percentage to jump straight back to 100%.",
        "The bar turns warm amber above 100% so you always know when extra boost is active.",
      ],
      icon: "wand",
    },
    {
      id: "layout-pip-lyrics",
      badge: "Everyday Comfort",
      title: "Better Resizing, Mini Player & Lyrics",
      summary:
        "The player now fits small and large windows cleanly, with handy extras for videos and music.",
      highlights: [
        "Settings cards arrange themselves cleanly when you resize the window — no squished text or cut-off buttons.",
        "Use the floating mini player button (or Alt + P) to keep videos on top of other apps.",
        "Press L during songs to show a clean, single line of synced lyrics above the controls.",
      ],
      icon: "layers",
    },
    {
      id: "community-updates",
      badge: "Community & Updates",
      title: "Stay Updated & Share Feedback",
      summary:
        "Find downloads, release notes, and friendly help right from the Settings footer.",
      highlights: [
        "Join us on Telegram (t.me/vaathimpv) or Reddit (r/LMPVEnhanced) for news and tips.",
        "Simple, plain-English update summaries are shared on every new release.",
        "Reopen this guide anytime in Settings → System → Replay What's New Tour.",
      ],
      icon: "monitor",
      tip: "Tip: Drag and drop any video, audio file, or link straight onto the player to start watching.",
    },
  ];
}

export const TOUR_STEPS: TourStep[] = buildTourSteps(TOUR_VERSION);
