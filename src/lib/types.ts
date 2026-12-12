export type Theme = "obsidian" | "blush" | "glass";
export type UiStyle = "liquid" | "fluent" | "material";
export type Density = "comfortable" | "compact";
export type TimeMode = "since" | "elapsed" | "countdown" | "none";
export type PresenceType = 0 | 2 | 3 | 5;

export interface ButtonConfig {
  label: string;
  url: string;
}

export interface Preset {
  id: string;
  name: string;
  appId: string;
  activityName: string;
  type: PresenceType;
  details: string;
  state: string;
  useVariables: boolean;
  party: { enabled: boolean; current: number; max: number };
  time: {
    mode: TimeMode;
    elapsedMinutes: number;
    countdownMinutes: number;
    anchorStart: number;
    anchorEnd: number;
  };
  large: { image: string; text: string };
  small: { image: string; text: string };
  buttons: { enabled: boolean; items: ButtonConfig[] };
}

export interface Settings {
  theme: Theme;
  style: UiStyle;
  accent: string;
  density: Density;
  reduceMotion: boolean;
  rpcEnabled: boolean;
  autostart: boolean;
  minimizeToTray: boolean;
  startMinimized: boolean;
  alwaysOnTop: boolean;
  autoReconnect: boolean;
  updateInterval: number;
  botToken: string;
  hasOnboarded: boolean;
}

export interface AppState {
  presets: Preset[];
  activeId: string;
  settings: Settings;
}

export interface RpcStatus {
  state: "off" | "connecting" | "connected" | "waiting" | "error";
  message?: string;
  user?: { username?: string; global_name?: string; avatar?: string } | null;
}

export interface Vars {
  time: string;
  cpu: string;
  ram: string;
  active_window: string;
  user?: string;
}

export interface AssetItem {
  name: string;
  type: number;
  url: string;
}

export interface DrppApi {
  bootstrap(): Promise<{ state: AppState; version: string; sessionStart: number; status: RpcStatus }>;
  saveState(state: AppState): Promise<boolean>;
  applyPresence(preset: Preset): Promise<boolean>;
  setEnabled(enabled: boolean): Promise<boolean>;
  resetSession(): Promise<number>;
  setTheme(theme: Theme): Promise<boolean>;
  setAutostart(enabled: boolean): Promise<boolean>;
  sampleVars(): Promise<{ vars: Vars; sessionStart: number; status: RpcStatus }>;
  listAssets(appId: string, token: string): Promise<{ ok: boolean; assets?: AssetItem[]; error?: string; ownerId?: string }>;
  lookupApp(appId: string): Promise<{ ok: boolean; name?: string; description?: string; error?: string }>;
  exportJSON(payload: { name: string; json: string }): Promise<{ ok: boolean; path?: string; error?: string }>;
  importJSON(): Promise<{ ok: boolean; json?: string; path?: string; error?: string }>;
  openExternal(url: string): Promise<boolean>;
  version(): Promise<string>;
  minimize(): void;
  close(): void;
  quit(): void;
  onStatus(cb: (status: RpcStatus) => void): () => void;
  onExternalState(cb: (state: AppState) => void): () => void;
}

declare global {
  interface Window {
    drpp: DrppApi;
  }
}
