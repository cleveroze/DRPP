import type { AppState, DrppApi, Preset, RpcStatus, Theme, Vars } from "./types";

/** Browser-only mock so the UI can be previewed without Electron. */
const preset: Preset = {
  id: "mock-1",
  name: "Вечерний вайб",
  appId: "123456789012345678",
  activityName: "DRPP",
  type: 0,
  details: "Кодирую DRPP до утра",
  state: "glass · pink · spring",
  useVariables: false,
  party: { enabled: true, current: 2, max: 5 },
  time: { mode: "since", elapsedMinutes: 0, countdownMinutes: 60, anchorStart: 0, anchorEnd: 0 },
  large: { image: "", text: "мой вайб" },
  small: { image: "", text: "онлайн" },
  buttons: {
    enabled: true,
    items: [
      { label: "GitHub", url: "https://github.com/cleveroze" },
      { label: "Telegram", url: "https://t.me/OtherGramWorks" },
    ],
  },
};

const params = new URLSearchParams(location.search);

const state: AppState = {
  presets: [preset, { ...preset, id: "mock-2", name: "Работа", details: "Пишу код", state: "focus mode" }],
  activeId: "mock-1",
  settings: {
    theme: ((params.get("theme") as Theme) || "obsidian") as Theme,
    style: (params.get("style") as AppState["settings"]["style"]) || "liquid",
    accent: params.get("accent") || "pink",
    density: params.get("density") === "compact" ? "compact" : "comfortable",
    reduceMotion: false,
    rpcEnabled: true,
    autostart: false,
    minimizeToTray: true,
    startMinimized: false,
    alwaysOnTop: false,
    autoReconnect: true,
    updateInterval: 15,
    botToken: "",
    hasOnboarded: true,
  },
};

const vars: Vars = { time: "23:41", cpu: "18%", ram: "62%", active_window: "Code — drpp" };

export function createMockApi(): DrppApi {
  const noop = async () => true;
  return {
    bootstrap: async () => ({
      state: JSON.parse(JSON.stringify(state)) as AppState,
      version: "1.1.0",
      sessionStart: Math.floor(Date.now() / 1000) - 3725,
      status: { state: "connected" } as RpcStatus,
    }),
    saveState: noop,
    applyPresence: noop,
    setEnabled: noop,
    resetSession: async () => Math.floor(Date.now() / 1000),
    setTheme: noop,
    setAutostart: noop,
    sampleVars: async () => ({ vars, sessionStart: Math.floor(Date.now() / 1000) - 3725, status: { state: "connected" } }),
    listAssets: async () => ({ ok: true, assets: [] }),
    lookupApp: async () => ({ ok: true, name: "DRPP" }),
    exportJSON: async () => ({ ok: true }),
    importJSON: async () => ({ ok: false }),
    openExternal: noop,
    version: async () => "1.0.0",
    minimize: () => {},
    close: () => {},
    quit: () => {},
    onStatus: () => () => {},
    onExternalState: () => () => {},
  };
}
