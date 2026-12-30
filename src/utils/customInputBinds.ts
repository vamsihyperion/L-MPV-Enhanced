export interface CustomInputBind {
  id: string;
  key: string;
  command: string;
  comment?: string;
  enabled: boolean;
}

const STORAGE_KEY = "lmpv_custom_input_binds";
export const CUSTOM_BINDS_EVENT = "l-mpv-custom-binds-changed";

export function getCustomInputBinds(): CustomInputBind[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (b): b is CustomInputBind =>
        b &&
        typeof b.id === "string" &&
        typeof b.key === "string" &&
        typeof b.command === "string" &&
        typeof b.enabled === "boolean",
    );
  } catch {
    return [];
  }
}

export function saveCustomInputBinds(binds: CustomInputBind[]): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(binds));
    window.dispatchEvent(new Event(CUSTOM_BINDS_EVENT));
  } catch {
    // ignore storage quota errors
  }
}

export function createCustomBindId(): string {
  return `bind_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
}

/** Parses standard stock-mpv `input.conf` lines: `KEY command # optional comment`. */
export function parseInputConf(text: string): CustomInputBind[] {
  const out: CustomInputBind[] = [];
  for (const rawLine of text.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith("#")) continue;
    let body = line;
    let comment: string | undefined;
    const hashIdx = line.indexOf(" #");
    if (hashIdx >= 0) {
      body = line.slice(0, hashIdx).trim();
      comment = line.slice(hashIdx + 2).trim() || undefined;
    }
    const match = body.match(/^(\S+)\s+(.+)$/);
    if (!match) continue;
    const [, key, command] = match;
    if (!key || !command || command.toLowerCase() === "ignore") continue;
    out.push({
      id: createCustomBindId(),
      key: key.trim(),
      command: command.trim(),
      comment,
      enabled: true,
    });
  }
  return out;
}

/** Exports custom binds as a standard stock-mpv `input.conf` text file. */
export function formatInputConf(binds: CustomInputBind[]): string {
  const header = [
    "# L-MPV Enhanced — Custom mpv input.conf bindings",
    "# Format: KEY command # optional comment",
    "",
  ];
  const lines = binds.map((b) => {
    const prefix = b.enabled ? "" : "# ";
    const suffix = b.comment ? ` # ${b.comment}` : "";
    return `${prefix}${b.key} ${b.command}${suffix}`;
  });
  return [...header, ...lines, ""].join("\n");
}
