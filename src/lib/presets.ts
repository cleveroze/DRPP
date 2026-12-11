import type { Preset } from "./types";

export function uid(): string {
  return Math.random().toString(16).slice(2, 10) + Date.now().toString(16).slice(-4);
}

export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

export function blankPreset(name = "Новый статус"): Preset {
  return {
    id: uid(),
    name,
    appId: "",
    activityName: "",
    type: 0,
    details: "",
    state: "",
    useVariables: false,
    party: { enabled: false, current: 1, max: 5 },
    time: { mode: "since", elapsedMinutes: 0, countdownMinutes: 60, anchorStart: 0, anchorEnd: 0 },
    large: { image: "", text: "" },
    small: { image: "", text: "" },
    buttons: { enabled: false, items: [{ label: "", url: "" }, { label: "", url: "" }] },
  };
}

export function isUrl(value: string): boolean {
  return /^https?:\/\/[^\s]+$/i.test(value.trim());
}

export function normalizePreset(raw: Partial<Preset> & { name?: string }): Preset {
  const base = blankPreset(raw.name || "Пресет");
  return {
    ...base,
    ...raw,
    id: raw.id || base.id,
    party: { ...base.party, ...(raw.party || {}) },
    time: { ...base.time, ...(raw.time || {}) },
    large: { ...base.large, ...(raw.large || {}) },
    small: { ...base.small, ...(raw.small || {}) },
    buttons: {
      ...base.buttons,
      ...(raw.buttons || {}),
      items: (raw.buttons?.items || base.buttons.items).slice(0, 2),
    },
  } as Preset;
}

export const typeLabels: Record<number, string> = {
  0: "Играет в",
  2: "Слушает",
  3: "Смотрит",
  5: "Соревнуется",
};

export function formatClock(totalSeconds: number): string {
  const s = Math.max(0, Math.floor(totalSeconds));
  const hours = Math.floor(s / 3600);
  const minutes = Math.floor((s % 3600) / 60);
  const seconds = s % 60;
  const pad = (n: number) => String(n).padStart(2, "0");
  return hours > 0 ? `${hours}:${pad(minutes)}:${pad(seconds)}` : `${pad(minutes)}:${pad(seconds)}`;
}

export function elapsedParts(minutes: number): { hours: number; minutes: number } {
  return { hours: Math.floor(minutes / 60), minutes: minutes % 60 };
}

export function expandPreview(text: string, vars: Record<string, string>, enabled: boolean): string {
  if (!enabled) return text;
  let out = text;
  for (const [token, value] of Object.entries(vars)) {
    out = out.split(`{${token}}`).join(value);
  }
  return out;
}
