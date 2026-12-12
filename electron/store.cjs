"use strict";

const fs = require("node:fs");
const path = require("node:path");
const crypto = require("node:crypto");

const THEMES = ["obsidian", "blush", "glass"];

function uid() {
  return crypto.randomBytes(8).toString("hex");
}

function defaultPreset(name = "Мой статус") {
  return {
    id: uid(),
    name,
    appId: "",
    activityName: "",
    type: 0,
    details: "Просто чиллю",
    state: "DRPP • Discord Presence Pro",
    useVariables: false,
    party: { enabled: false, current: 1, max: 5 },
    time: {
      mode: "since",
      elapsedMinutes: 0,
      countdownMinutes: 60,
      anchorStart: 0,
      anchorEnd: 0,
    },
    large: { image: "", text: "" },
    small: { image: "", text: "" },
    buttons: {
      enabled: false,
      items: [
        { label: "", url: "" },
        { label: "", url: "" },
      ],
    },
  };
}

function defaultState() {
  const preset = defaultPreset();
  return {
    presets: [preset],
    activeId: preset.id,
    settings: {
      theme: "obsidian",
      rpcEnabled: false,
      autostart: false,
      minimizeToTray: true,
      startMinimized: false,
      alwaysOnTop: false,
      autoReconnect: true,
      updateInterval: 15,
      botToken: "",
      hasOnboarded: false,
    },
  };
}

function normalizePreset(raw) {
  const base = defaultPreset(raw?.name || "Пресет");
  const preset = { ...base, ...raw };
  preset.party = { ...base.party, ...(raw?.party || {}) };
  preset.time = { ...base.time, ...(raw?.time || {}) };
  preset.large = { ...base.large, ...(raw?.large || {}) };
  preset.small = { ...base.small, ...(raw?.small || {}) };
  preset.buttons = { ...base.buttons, ...(raw?.buttons || {}) };
  preset.buttons.items = (raw?.buttons?.items || base.buttons.items).slice(0, 2).map((b) => ({
    label: String(b?.label || ""),
    url: String(b?.url || ""),
  }));
  while (preset.buttons.items.length < 2) preset.buttons.items.push({ label: "", url: "" });
  preset.id = typeof raw?.id === "string" && raw.id ? raw.id : uid();
  preset.name = String(preset.name || "Пресет");
  preset.appId = String(preset.appId || "").replace(/\D/g, "").slice(0, 32);
  preset.type = [0, 2, 3, 5].includes(Number(preset.type)) ? Number(preset.type) : 0;
  preset.details = String(preset.details || "").slice(0, 128);
  preset.state = String(preset.state || "").slice(0, 128);
  preset.large.text = String(preset.large.text || "").slice(0, 128);
  preset.small.text = String(preset.small.text || "").slice(0, 128);
  preset.party.current = clamp(Math.round(Number(preset.party.current) || 1), 1, 999);
  preset.party.max = clamp(Math.round(Number(preset.party.max) || 5), preset.party.current, 999);
  preset.time.mode = ["since", "elapsed", "countdown", "none"].includes(preset.time.mode)
    ? preset.time.mode
    : "since";
  preset.time.elapsedMinutes = clamp(Math.round(Number(preset.time.elapsedMinutes) || 0), 0, 60 * 24 * 365);
  preset.time.countdownMinutes = clamp(Math.round(Number(preset.time.countdownMinutes) || 0), 0, 60 * 24 * 30);
  return preset;
}

function normalizeState(raw) {
  const fallback = defaultState();
  if (!raw || typeof raw !== "object") return fallback;
  const presets = Array.isArray(raw.presets) && raw.presets.length
    ? raw.presets.slice(0, 64).map(normalizePreset)
    : fallback.presets;
  const activeId = presets.some((p) => p.id === raw.activeId) ? raw.activeId : presets[0].id;
  return {
    presets,
    activeId,
    settings: {
      theme: THEMES.includes(raw.settings?.theme) ? raw.settings.theme : "obsidian",
      style: ["liquid", "fluent", "material"].includes(raw.settings?.style) ? raw.settings.style : "liquid",
      accent: String(raw.settings?.accent || "pink").slice(0, 24),
      density: raw.settings?.density === "compact" ? "compact" : "comfortable",
      reduceMotion: Boolean(raw.settings?.reduceMotion),
      rpcEnabled: Boolean(raw.settings?.rpcEnabled),
      autostart: Boolean(raw.settings?.autostart),
      minimizeToTray: raw.settings?.minimizeToTray !== false,
      startMinimized: Boolean(raw.settings?.startMinimized),
      alwaysOnTop: Boolean(raw.settings?.alwaysOnTop),
      autoReconnect: raw.settings?.autoReconnect !== false,
      updateInterval: clamp(Math.round(Number(raw.settings?.updateInterval) || 15), 5, 120),
      botToken: String(raw.settings?.botToken || "").slice(0, 200),
      hasOnboarded: Boolean(raw.settings?.hasOnboarded),
    },
  };
}

class Store {
  constructor(dir) {
    this.file = path.join(dir, "drpp.json");
    this.dir = dir;
    this.state = this.read();
  }

  read() {
    try {
      const raw = JSON.parse(fs.readFileSync(this.file, "utf8"));
      return normalizeState(raw);
    } catch {
      return defaultState();
    }
  }

  get() {
    return this.state;
  }

  set(next) {
    this.state = normalizeState(next);
    return this.state;
  }

  save() {
    try {
      fs.mkdirSync(this.dir, { recursive: true });
      const tmp = `${this.file}.tmp`;
      fs.writeFileSync(tmp, JSON.stringify(this.state, null, 2), "utf8");
      fs.renameSync(tmp, this.file);
    } catch (error) {
      console.error("store save failed", error);
    }
  }
}

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

module.exports = { Store, defaultPreset, defaultState, normalizePreset, normalizeState, clamp, uid };
