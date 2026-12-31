import {
  AVAILABLE_CHANGELOG_VERSIONS,
  RELEASE_CHANGELOGS,
} from "./changelogs";

export const TOUR_VERSION = "2.0.5";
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
 * Returns all bundled changelog release versions (newest first).
 */
export function getAvailableChangelogVersions(): string[] {
  return AVAILABLE_CHANGELOG_VERSIONS;
}

/**
 * Resolves the changelog version key that best matches `version`.
 * Uses exact match when present; otherwise falls back to the newest bundled entry.
 */
export function resolveChangelogVersion(version: string): string {
  const v = normalizeTourVersion(version);
  if (RELEASE_CHANGELOGS[v]) return v;
  return AVAILABLE_CHANGELOG_VERSIONS[0] ?? TOUR_VERSION;
}

/**
 * Returns the real plain-English What's New steps for the requested release tag.
 * Falls back to the latest bundled changelog if a tag has no dedicated entry yet.
 */
export function buildTourSteps(version: string): TourStep[] {
  const key = resolveChangelogVersion(version);
  return RELEASE_CHANGELOGS[key] ?? [];
}

export const TOUR_STEPS: TourStep[] = buildTourSteps(TOUR_VERSION);
