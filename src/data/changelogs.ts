import type { TourStep } from "./tourSteps";

/**
 * Plain-English, per-release changelogs for the in-app What's New tour.
 * Keep every entry in simple everyday English — no code, filenames, or technical jargon.
 * Keys must be normalized semver strings without a leading "v" (newest first).
 */
export const RELEASE_CHANGELOGS: Record<string, TourStep[]> = {
  "2.0.8": [
    {
      id: "v208-badges",
      badge: "What's New in v2.0.8",
      title: "Dolby Cinema & HDR10+ Smart Badges",
      summary:
        "Crisper, thickened format badges now appear automatically when both video and audio match Dolby standards or HDR10+ metadata is detected.",
      highlights: [
        "Shows the clean Dolby Cinema badge when Dolby Vision video pairs with Dolby audio — without repeating the audio codec logo.",
        "Displays the rainbow HDR10+ badge automatically whenever MediaInfo detects HDR10+ metadata.",
        "Includes Auto-Crop Black Bars and an optional bitstream inspector in the right-click menu.",
      ],
      icon: "sparkles",
      tip: "Audio-only Dolby Atmos files automatically switch to the vertical Atmos badge when there is no video.",
    },
    {
      id: "v208-typography",
      badge: "Readability & Control",
      title: "Custom Font Family, Size & Weight",
      summary:
        "Tune player text for any screen right from Settings → Appearance → Fonts with sharper default Medium weight and unified rendering.",
      highlights: [
        "Pick from 9 built-in fonts (including Segoe UI / Roboto, Noto Sans, and Verdana) plus your own fonts from the fonts/ folder.",
        "Adjust Font Weight (Regular, Medium, SemiBold, Bold) and Font Size (85%–130%) with a live preview.",
        "Audio output selection now auto-hides the popover cleanly, and Settings stays open until you click X.",
      ],
      icon: "sliders",
      tip: "Fonts, size, and weight scale across tabs, popovers, menus, and Video / HDR descriptions while leaving subtitle sizing independent.",
    },
    {
      id: "v208-linux-venue",
      badge: "Public Linux Release & Audio",
      title: "Public Linux Release & Venue Immersion 360°",
      summary:
        "Linux moves out of beta into the main public release alongside Windows, with Venue Immersion 360° spatial presets ready for headphones and stereo setups.",
      highlights: [
        "Download universal AppImage, Debian/Ubuntu .deb, or native Fedora .rpm right from the main v2.0.8 release page.",
        "Right-click → Audio → Venue Immersion 360° to switch between Off, Studio, Hall, and Dome 7.1.4.",
        "Larger Audio Tracks and Media Info overlays with visible thin scrollbars so long lists are easy to spot.",
      ],
      icon: "monitor",
      tip: "Check Media Info → Audio anytime to see which Venue Immersion preset is currently active.",
    },
  ],
  "2.0.7": [
    {
      id: "v207-video-menu",
      badge: "What's New in v2.0.7",
      title: "Frame Scale & Aspect Ratio Back in Video Menu",
      summary:
        "Quick framing and aspect ratio controls are right inside the Video right-click menu again.",
      highlights: [
        "Switch between Fit, Fill, and Stretch right from Right-Click → Video.",
        "Pick Auto, 16:9, 16:10, 21:9 (Ultrawide), or 4:3 aspect ratios in one click.",
      ],
      icon: "monitor",
      tip: "Right-click any playing video and open Video to jump straight to framing or HDR options.",
    },
    {
      id: "v207-linux-yt",
      badge: "Linux Beta Upgrade",
      title: "Zero-Setup YouTube Playback on Linux",
      summary:
        "The Linux Beta AppImage is now completely self-contained for streaming and desktop playback.",
      highlights: [
        "Includes built-in YouTube streaming tools so fresh Linux systems need zero extra installs.",
        "Updated Linux media engine with smoother playback, cleaner Wayland hints, and writable settings storage.",
      ],
      icon: "sparkles",
      tip: "On Linux Wayland, press Alt + Space and choose Always on Top to pin the window.",
    },
  ],
  "2.0.6": [
    {
      id: "v206-window-gallery",
      badge: "What's New in v2.0.6",
      title: "Free Window Resizing & Screenshot Drag-Out",
      summary:
        "Resize the player window freely down to a compact size, and drag screenshots straight out of the gallery into other apps.",
      highlights: [
        "Turn off Lock window aspect ratio in Settings to resize the window to any shape.",
        "Smaller minimum window size (400×220) for multitasking while watching.",
        "Drag one or multiple screenshots directly from the gallery into File Explorer or chat apps.",
      ],
      icon: "sparkles",
      tip: "Multi-select screenshots in the gallery before dragging to move them together.",
    },
    {
      id: "v206-safety-polish",
      badge: "Reliability & Polish",
      title: "Safer Track Exports & Cleaner UI",
      summary:
        "Audio and subtitle exports now finish cleanly before replacing files, and several visual and cross-platform polish fixes landed.",
      highlights: [
        "Exported audio and subtitle tracks are saved safely so cancelled or failed exports never leave broken files.",
        "Still images no longer show the activity strip or run unnecessary analysis.",
        "Cleaner floating control bar hover, unified English status messages, and improved Linux Beta compatibility.",
      ],
      icon: "sliders",
      tip: "Switch to any earlier version from the Release menu at the top right.",
    },
  ],
  "2.0.5": [
    {
      id: "v205-tour",
      badge: "What's New in v2.0.5",
      title: "Real Per-Release Changelogs in the Tour",
      summary:
        "The What's New tour now shows accurate plain-English notes for each release version instead of repeating older slides.",
      highlights: [
        "Every release tag has its own dedicated What's New highlights.",
        "Use the Release dropdown at the top right to browse earlier updates from v2.0.5 down to v1.2.3.",
        "Works completely offline right inside the player.",
      ],
      icon: "sparkles",
      tip: "Use Left / Right arrows to move between slides, or Esc to close.",
    },
    {
      id: "v205-windows-focus",
      badge: "Streamlined Release",
      title: "Windows-Focused & English by Default",
      summary:
        "Cleaned up release packaging and ensured fresh installs always launch in English.",
      highlights: [
        "Fresh installs open in English by default — switch to Russian anytime in Settings.",
        "All 15 built-in upscaling shaders, true-to-original colors, interactive DVD/Blu-ray menus, and Hi-Res audio included.",
      ],
      icon: "monitor",
      tip: "Replay this guide anytime from Settings → System → Replay What's New Tour.",
    },
  ],
  "2.0.4": [
    {
      id: "v204-overview",
      badge: "What's New in v2.0.4",
      title: "Fresh Starts in English & Cleaner Labels",
      summary:
        "First-time launches now always open in English, and remaining non-English fallback labels have been cleaned up.",
      highlights: [
        "Fresh installs always start in English — you can still switch to Russian anytime in Settings.",
        "Cleaned up graphics fallback wording in Settings → System and Upscaling.",
        "Every previous release note is now browsable right from the version dropdown above.",
      ],
      icon: "sparkles",
      tip: "Use Left / Right arrows to move between slides, or Esc to close.",
    },
    {
      id: "v204-tour-fix",
      badge: "What's New Tour",
      title: "Accurate Per-Release Update Guides",
      summary:
        "The What's New tour now shows real notes matched to each release tag instead of repeating old slides.",
      highlights: [
        "Each release version displays its own dedicated highlights.",
        "Switch versions in the top dropdown to review changes from earlier releases.",
        "Works completely offline right inside the player.",
      ],
      icon: "layers",
    },
    {
      id: "v204-included",
      badge: "Still Included",
      title: "Everything Added in the v2.0 Series",
      summary:
        "All major v2.0 upgrades are built in and ready out of the box.",
      highlights: [
        "True-to-original colors by default with one-click Apply Auto-Match.",
        "15 built-in upscaling and sharpening shaders ready in right-click → Video FX.",
        "Interactive DVD & Blu-ray menus, Hi-Res / DoP audio output, and smoother YouTube streaming.",
      ],
      icon: "monitor",
      tip: "Replay this guide anytime from Settings → System → Replay What's New Tour.",
    },
  ],
  "2.0.3": [
    {
      id: "v203-overview",
      badge: "What's New in v2.0.3",
      title: "Reliable Startup Across Regional Languages",
      summary:
        "Improved playback engine startup reliability on systems using regional number and language formats.",
      highlights: [
        "Prevents startup failures caused by regional decimal formatting.",
        "Keeps all v2.0 playback, shader, color, and disc features intact.",
        "Smooth automatic updates on Windows.",
      ],
      icon: "sparkles",
    },
  ],
  "2.0.2": [
    {
      id: "v202-overview",
      badge: "What's New in v2.0.2",
      title: "Shader Storage & Stability Polish",
      summary:
        "Improved where built-in shaders are stored so they stay accessible even in restricted folders.",
      highlights: [
        "Built-in upscaling shaders automatically save into a writable user folder when the app folder is read-only.",
        "Updated README guides and plain-English release notes.",
        "Preserves custom shaders you have already imported.",
      ],
      icon: "layers",
    },
  ],
  "2.0.1": [
    {
      id: "v201-colors",
      badge: "Color Accuracy",
      title: "True-to-Original Colors by Default",
      summary:
        "Colors now match standard mpv out of the box on Windows, with no unexpected warmth or tint shift.",
      highlights: [
        "Automatic color and HDR settings match standard mpv defaults.",
        "Simple Auto / On / Off dropdowns in Settings → Video / HDR.",
        "Click Apply Auto-Match anytime to return to recommended automatic colors.",
      ],
      icon: "monitor",
    },
    {
      id: "v201-shaders",
      badge: "Built-In Shaders",
      title: "15 Upscaling Shaders Included Automatically",
      summary:
        "Curated upscaling, sharpening, and smoothing shaders now ship right inside both the installer and portable download.",
      highlights: [
        "Open right-click → Video FX to switch between 7 ready-to-use upscalers and enhancers.",
        "Anime4K Fast presets are included and ready right out of the box.",
        "Any custom shaders you import are never overwritten.",
      ],
      icon: "wand",
    },
    {
      id: "v201-youtube",
      badge: "Online Streaming",
      title: "Smoother YouTube Streaming with Audio",
      summary:
        "Fixed YouTube links closing early or starting without sound, whether opened from the player or terminal.",
      highlights: [
        "Better compatibility with current YouTube playback links and saved browser cookies.",
        "Output Device moved to the top of the Audio menu for faster switching.",
        "Videos with many audio tracks now show cleanly in pages with a Show more button.",
      ],
      icon: "audio",
    },
    {
      id: "v201-ui",
      badge: "Cleaner Controls",
      title: "Streamlined Settings & Helpful Tooltips",
      summary:
        "Removed duplicate controls from Settings and added plain-English tooltips when you hover over buttons.",
      highlights: [
        "Hover over Settings options, bottom bar icons, and floating Disc remote buttons to see quick tips.",
        "Removed duplicate disc menu controls inside Settings — keep using the floating Disc button or right-click menu.",
        "Updated README with a quick-reference screenshot and plain-English Color & HDR guide.",
      ],
      icon: "sliders",
    },
  ],
  "2.0.0": [
    {
      id: "v200-disc",
      badge: "Disc Menus",
      title: "Interactive DVD & Blu-ray Menus",
      summary:
        "Click directly on DVD and Blu-ray menus or use the floating Disc remote without covering the video.",
      highlights: [
        "Working mouse clicks and OK / Arrow / Menu / Back remote controls on disc ISOs.",
        "1-click Disc Titles list to jump straight to the main feature or extras.",
        "Bottom player bar stays neatly below the picture so menus stay easy to read.",
      ],
      icon: "layers",
    },
    {
      id: "v200-audio",
      badge: "Hi-Res Audio",
      title: "Exclusive Mode, DoP & Quick DAC Switching",
      summary:
        "Built for external DACs and audiophile setups, right from the first-level Audio menu.",
      highlights: [
        "Switch between Normal Output, Exclusive Mode (Bit-Perfect), DSD over PCM (DoP), and Surround modes.",
        "Automatically sets safe volume and clean signal path when DoP is active.",
        "Live audio signal readout shows what is going in and out.",
      ],
      icon: "audio",
    },
    {
      id: "v200-playback",
      badge: "Playback & Shortcuts",
      title: "Startup Volume, Play from Start & Preset Actions",
      summary:
        "More control over how every file starts and how your keyboard shortcuts work.",
      highlights: [
        "Toggle Always play from start so videos begin from the beginning every time.",
        "Set your preferred default startup volume and maximum boost limit.",
        "Keybindings now include a ready-made action dropdown with automatic conflict warnings.",
      ],
      icon: "terminal",
    },
    {
      id: "v200-polish",
      badge: "Reliability",
      title: "Stricter Language Lock & Network Shares",
      summary:
        "Smoother experience for installer language selection and shared home network folders.",
      highlights: [
        "Installer and player now remember and stick to your chosen interface language.",
        "Prevented sudden player exits when opening files from home network (SMB) shares.",
      ],
      icon: "sparkles",
    },
  ],
  "1.2.3": [
    {
      id: "v123-color",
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
      id: "v123-shortcuts",
      badge: "Shortcuts",
      title: "Picture Keys & Custom Shortcuts",
      summary:
        "Control picture levels quickly from your keyboard, or create your own shortcut actions.",
      highlights: [
        "Press 1 / 2 for Contrast, 3 / 4 for Brightness, 5 / 6 for Exposure, and 7 / 8 for Saturation.",
        "Press Alt + Backspace anytime to reset all picture and color levels.",
        "In Settings → Keybindings, add custom actions and import or export your shortcut list.",
      ],
      icon: "terminal",
    },
    {
      id: "v123-audio-logos",
      badge: "Sound Logos & Volume",
      title: "Sharper Logos & Fine Volume Control",
      summary:
        "Official sound logos and precise 1% volume steps right on the player bar.",
      highlights: [
        "Clear official logos for Dolby Atmos, TrueHD, DTS-HD Master Audio, and standard DTS.",
        "Use − and + buttons beside the volume slider for 1% steps (hold Shift for 5%).",
        "Settings cards stay neatly aligned when resizing the window.",
      ],
      icon: "audio",
    },
  ],
};

export const AVAILABLE_CHANGELOG_VERSIONS: string[] = Object.keys(RELEASE_CHANGELOGS);
