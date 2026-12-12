export interface Accent {
  id: string;
  name: string;
  color: string;
}

export const ACCENTS: Accent[] = [
  { id: "pink", name: "Нежно-розовый", color: "#ff9ec7" },
  { id: "rose", name: "Розовый", color: "#ff8fa3" },
  { id: "coral", name: "Коралловый", color: "#ff9e7a" },
  { id: "amber", name: "Янтарный", color: "#ffc46b" },
  { id: "lime", name: "Лаймовый", color: "#c6e86b" },
  { id: "mint", name: "Мятный", color: "#7fe3b0" },
  { id: "teal", name: "Бирюзовый", color: "#5fd6d2" },
  { id: "sky", name: "Небесный", color: "#6fc3ff" },
  { id: "indigo", name: "Индиго", color: "#8e9bff" },
  { id: "violet", name: "Фиолетовый", color: "#b79cff" },
  { id: "magenta", name: "Маджента", color: "#f08fd8" },
  { id: "graphite", name: "Графит", color: "#b9c0cc" },
];

export const DEFAULT_ACCENT = "pink";

export function accentById(id: string): Accent {
  return ACCENTS.find((item) => item.id === id) || ACCENTS[0];
}

function hexToRgb(hex: string): [number, number, number] {
  const value = hex.replace("#", "");
  return [
    parseInt(value.slice(0, 2), 16),
    parseInt(value.slice(2, 4), 16),
    parseInt(value.slice(4, 6), 16),
  ];
}

function shift(hex: string, amount: number): string {
  const [r, g, b] = hexToRgb(hex);
  const to = amount < 0 ? 0 : 255;
  const ratio = Math.abs(amount);
  const channel = (value: number) => Math.round(value + (to - value) * ratio);
  return `#${[channel(r), channel(g), channel(b)].map((c) => c.toString(16).padStart(2, "0")).join("")}`;
}

export function applyAccent(accentId: string) {
  const accent = accentById(accentId);
  const [r, g, b] = hexToRgb(accent.color);
  const style = document.body.style;
  style.setProperty("--accent", accent.color);
  style.setProperty("--accent-strong", shift(accent.color, -0.16));
  style.setProperty("--accent-soft", `rgba(${r}, ${g}, ${b}, 0.16)`);
  style.setProperty("--accent-soft-strong", `rgba(${r}, ${g}, ${b}, 0.28)`);
  style.setProperty("--accent-glow", `rgba(${r}, ${g}, ${b}, 0.32)`);
}
