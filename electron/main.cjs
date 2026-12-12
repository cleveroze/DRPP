"use strict";

const { app, BrowserWindow, Tray, Menu, ipcMain, shell, dialog, nativeImage } = require("electron");
const path = require("node:path");
const fs = require("node:fs");
const { Store } = require("./store.cjs");
const { DiscordRPC } = require("./rpc.cjs");
const { buildActivity, isUrl } = require("./activity.cjs");
const { VarsSampler } = require("./vars.cjs");

const ROOT = path.join(__dirname, "..");
const DEV = !app.isPackaged;
const ASSETS = DEV ? path.join(ROOT, "public") : path.join(ROOT, "dist");

let win = null;
let tray = null;
let store = null;
let rpc = null;
let quitting = false;
let sessionStart = Math.floor(Date.now() / 1000);
let lastPayload = "";
let lastStatus = { state: "off", message: "" };
let applyTimer = null;
let lastAppliedAt = 0;
let cachedVars = {};

const vars = new VarsSampler();

if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.on("second-instance", () => showWindow());
}

function readAsset(name) {
  const candidates = [
    path.join(ASSETS, name),
    path.join(ROOT, "public", name),
    path.join(ROOT, "build", name),
  ];
  for (const file of candidates) {
    try {
      return fs.readFileSync(file);
    } catch {
      /* try the next location */
    }
  }
  return null;
}

/** Reads through Node's fs so icons keep working when packed into app.asar. */
function loadIcon(name) {
  const buffer = readAsset(name);
  if (!buffer) return nativeImage.createEmpty();
  const image = nativeImage.createFromBuffer(buffer);
  return image.isEmpty() ? nativeImage.createEmpty() : image;
}

function createWindow() {
  win = new BrowserWindow({
    width: 1220,
    height: 800,
    minWidth: 1000,
    minHeight: 660,
    show: false,
    frame: false,
    roundedCorners: true,
    backgroundColor: "#00000000",
    icon: loadIcon("icon.png"),
    title: "DRPP",
    webPreferences: {
      preload: path.join(__dirname, "preload.cjs"),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      backgroundThrottling: false,
      spellcheck: false,
    },
  });

  if (DEV) {
    win.loadURL(process.env.DRPP_DEV_URL || "http://localhost:5173");
  } else {
    win.loadFile(path.join(ASSETS, "index.html"));
  }

  win.once("ready-to-show", () => {
    const settings = store.get().settings;
    applyTheme(settings.theme);
    win.setAlwaysOnTop(Boolean(settings.alwaysOnTop));
    const hidden = process.argv.includes("--hidden") || (settings.startMinimized && !process.env.DRPP_SHOT);
    if (!hidden) win.show();
  });

  if (!app.isPackaged && process.env.DRPP_SHOT) {
    win.webContents.once("did-finish-load", () => {
      setTimeout(async () => {
        try {
          const image = await win.webContents.capturePage();
          require("node:fs").writeFileSync(process.env.DRPP_SHOT, image.toPNG());
        } catch (error) {
          console.error("screenshot failed", error);
        }
        app.exit(0);
      }, 2600);
    });
  }

  win.on("close", (event) => {
    if (!quitting && store.get().settings.minimizeToTray) {
      event.preventDefault();
      win.hide();
    }
  });

  win.on("closed", () => {
    win = null;
  });

  win.webContents.on("will-navigate", (event, url) => {
    event.preventDefault();
    if (isUrl(url)) shell.openExternal(url);
  });

  if (DEV) win.webContents.openDevTools({ mode: "detach" });
}

function showWindow() {
  if (!win) return createWindow();
  if (win.isMinimized()) win.restore();
  win.show();
  win.focus();
}

function applyTheme(theme) {
  if (!win || win.isDestroyed()) return;
  try {
    win.setBackgroundMaterial(theme === "glass" ? "acrylic" : "none");
  } catch {
    /* Windows 10 fallback: CSS glass only */
  }
  win.setVibrancy?.(null);
}

function sendStatus(status) {
  lastStatus = status;
  if (win && !win.isDestroyed()) win.webContents.send("rpc:status", status);
}

let updateTimer = null;

function applyWindowSettings() {
  const settings = store.get().settings;
  if (win && !win.isDestroyed()) {
    win.setAlwaysOnTop(Boolean(settings.alwaysOnTop));
  }
  if (rpc) rpc.autoReconnect = settings.autoReconnect !== false;
}

function restartUpdateTimer() {
  if (updateTimer) clearInterval(updateTimer);
  const seconds = Math.max(5, Math.min(120, Number(store.get().settings.updateInterval) || 15));
  updateTimer = setInterval(() => {
    if (store.get().settings.rpcEnabled) applyNow(false);
  }, seconds * 1000);
}

function activePreset() {
  const state = store.get();
  return state.presets.find((p) => p.id === state.activeId) || state.presets[0] || null;
}

function applyNow(force = false) {
  clearTimeout(applyTimer);
  applyTimer = null;
  const state = store.get();
  const preset = activePreset();
  if (!state.settings.rpcEnabled) {
    lastPayload = "";
    rpc.stop();
    return;
  }
  if (!preset || !/^\d{17,20}$/.test(preset.appId)) {
    sendStatus({ state: "error", message: "Укажи Application ID (17–20 цифр)" });
    rpc.stop();
    return;
  }
  const gap = Date.now() - lastAppliedAt;
  if (!force && gap < 2400) {
    applyTimer = setTimeout(() => applyNow(true), 2400 - gap);
    return;
  }
  cachedVars = vars.sample();
  const activity = buildActivity(preset, { sessionStart, vars: cachedVars });
  const payload = JSON.stringify({ appId: preset.appId, activity });
  if (!force && payload === lastPayload) return;
  lastPayload = payload;
  lastAppliedAt = Date.now();

  if (rpc.clientId !== preset.appId || rpc.stopped) rpc.start(preset.appId);
  rpc.setActivity(activity);
}

function scheduleApply(force = false) {
  clearTimeout(applyTimer);
  applyTimer = setTimeout(() => applyNow(force), 350);
}

function setupTray() {
  const image = loadIcon("tray.png");
  const fallback = image.isEmpty() ? loadIcon("icon.png") : image;
  tray = new Tray(fallback);
  tray.setToolTip("DRPP — Discord Presence Pro");
  refreshTrayMenu();
  tray.on("click", () => showWindow());
}

function refreshTrayMenu() {
  if (!tray) return;
  const enabled = store.get().settings.rpcEnabled;
  const menu = Menu.buildFromTemplate([
    { label: "Показать DRPP", click: () => showWindow() },
    { type: "separator" },
    {
      label: "RPC включён",
      type: "checkbox",
      checked: enabled,
      click: (item) => {
        store.get().settings.rpcEnabled = item.checked;
        store.save();
        lastPayload = "";
        if (item.checked) applyNow(true);
        else rpc.stop();
        if (win && !win.isDestroyed()) win.webContents.send("state:external", store.get());
      },
    },
    { type: "separator" },
    { label: "Выход", click: () => { quitting = true; app.quit(); } },
  ]);
  tray.setContextMenu(menu);
}

function registerIpc() {  ipcMain.handle("app:bootstrap", () => ({
    state: store.get(),
    version: app.getVersion(),
    sessionStart,
    status: lastStatus,
    platform: process.platform,
  }));

  ipcMain.handle("store:save", (_e, next) => {
    store.set(next);
    store.save();
    refreshTrayMenu();
    applyWindowSettings();
    restartUpdateTimer();
    scheduleApply();
    return true;
  });

  ipcMain.handle("rpc:apply", (_e, preset) => {
    const state = store.get();
    const index = state.presets.findIndex((p) => p.id === preset?.id);
    if (index === -1) return false;
    state.presets[index] = preset;
    state.activeId = preset.id;
    store.save();
    const mode = preset.time?.mode;
    if (mode === "since" && !state.settings.sinceStarted) {
      sessionStart = Math.floor(Date.now() / 1000);
    }
    scheduleApply();
    return true;
  });

  ipcMain.handle("rpc:enabled", (_e, enabled) => {
    store.get().settings.rpcEnabled = Boolean(enabled);
    store.save();
    refreshTrayMenu();
    lastPayload = "";
    if (enabled) {
      sessionStart = Math.floor(Date.now() / 1000);
      applyNow(true);
    } else {
      rpc.stop();
    }
    return true;
  });

  ipcMain.handle("vars:sample", () => ({ vars: vars.sample(), sessionStart, status: lastStatus }));

  ipcMain.handle("rpc:resetSession", () => {
    sessionStart = Math.floor(Date.now() / 1000);
    lastPayload = "";
    if (store.get().settings.rpcEnabled) applyNow(true);
    return sessionStart;
  });

  ipcMain.handle("theme:set", (_e, theme) => {
    applyTheme(theme);
    return true;
  });

  ipcMain.handle("autostart:set", (_e, enabled) => {
    const settings = {
      openAtLogin: Boolean(enabled),
      path: process.execPath,
      args: ["--hidden"],
    };
    try {
      app.setLoginItemSettings(settings);
    } catch {
      return false;
    }
    store.get().settings.autostart = Boolean(enabled);
    store.save();
    return app.getLoginItemSettings().openAtLogin;
  });

  ipcMain.handle("app:lookup", async (_e, appId) => {
    try {
      const res = await fetch(`https://discord.com/api/v10/applications/${encodeURIComponent(appId)}/rpc`, {
        headers: { "User-Agent": "DRPP/1.0" },
      });
      if (!res.ok) return { ok: false, error: `HTTP ${res.status}` };
      const data = await res.json();
      return { ok: true, name: data.name || "", description: data.description || "", icon: data.icon || "" };
    } catch (error) {
      return { ok: false, error: String(error.message || error) };
    }
  });

  ipcMain.handle("assets:list", async (_e, appId, token) => {
    const raw = String(token || store.get().settings.botToken || "").trim();
    if (!/^\d{17,20}$/.test(String(appId || ""))) return { ok: false, error: "Сначала укажи Application ID" };
    if (!raw) return { ok: false, error: "Нужен Bot Token из Developer Portal → Bot" };
    try {
      const res = await fetch(
        `https://discord.com/api/v10/applications/${encodeURIComponent(appId)}/assets`,
        { headers: { Authorization: `Bot ${raw}`, "User-Agent": "DRPP/1.0" } }
      );
      if (res.status === 401 || res.status === 403) {
        return { ok: false, error: "Токен не подошёл: нужен Bot Token этого приложения" };
      }
      if (!res.ok) return { ok: false, error: `Discord ответил HTTP ${res.status}` };
      const list = await res.json();
      const assets = (Array.isArray(list) ? list : []).map((a) => ({
        name: a.name,
        type: a.type,
        url: a.type === 1 ? `https://cdn.discordapp.com/app-assets/${appId}/${a.id}.png` : "",
      }));
      let ownerId = "";
      try {
        const me = await fetch("https://discord.com/api/v10/users/@me", {
          headers: { Authorization: `Bot ${raw}`, "User-Agent": "DRPP/1.0" },
        });
        if (me.ok) {
          const user = await me.json();
          ownerId = String(user.id || "");
        }
      } catch {
        /* optional hint only */
      }
      return { ok: true, assets, ownerId };
    } catch (error) {
      return { ok: false, error: String(error.message || error) };
    }
  });

  ipcMain.handle("dialog:export", async (_e, payload) => {
    const { canceled, filePath } = await dialog.showSaveDialog(win, {
      title: "Сохранить профили DRPP",
      defaultPath: payload?.name || "drpp-presets.json",
      filters: [{ name: "DRPP JSON", extensions: ["json"] }],
    });
    if (canceled || !filePath) return { ok: false };
    try {
      require("node:fs").writeFileSync(filePath, payload?.json || "", "utf8");
      return { ok: true, path: filePath };
    } catch (error) {
      return { ok: false, error: String(error.message || error) };
    }
  });

  ipcMain.handle("dialog:import", async () => {
    const { canceled, filePaths } = await dialog.showOpenDialog(win, {
      title: "Импорт профилей DRPP",
      properties: ["openFile"],
      filters: [{ name: "DRPP JSON", extensions: ["json"] }],
    });
    if (canceled || !filePaths?.[0]) return { ok: false };
    try {
      const json = require("node:fs").readFileSync(filePaths[0], "utf8");
      return { ok: true, json, path: filePaths[0] };
    } catch (error) {
      return { ok: false, error: String(error.message || error) };
    }
  });

  ipcMain.handle("shell:open", (_e, url) => {
    if (isUrl(url)) shell.openExternal(url);
    return true;
  });

  ipcMain.handle("app:version", () => app.getVersion());

  ipcMain.on("win:minimize", () => win?.hide());
  ipcMain.on("win:close", () => {
    if (store.get().settings.minimizeToTray) win?.hide();
    else win?.close();
  });
  ipcMain.on("app:quit", () => {
    quitting = true;
    app.quit();
  });
}

app.whenReady().then(() => {
  store = new Store(app.getPath("userData"));
  rpc = new DiscordRPC();
  rpc.on("status", (status) => {
    sendStatus(status);
    if (status.state === "connected" && status.user?.global_name) vars.user = status.user.global_name;
  });
  rpc.on("error", (error) => sendStatus({ state: "error", message: error.message }));
  vars.user = "";
  rpc.autoReconnect = store.get().settings.autoReconnect !== false;

  applyTheme(store.get().settings.theme);
  registerIpc();
  setupTray();
  createWindow();

  if (store.get().settings.rpcEnabled) {
    setTimeout(() => applyNow(true), 1200);
  }

  restartUpdateTimer();

  app.on("activate", () => showWindow());
});

app.on("before-quit", () => {
  quitting = true;
  try {
    rpc?.clearActivity();
    rpc?.stop();
  } catch {
    /* ignore */
  }
});

app.on("window-all-closed", () => {
  /* keep running in tray */
});
