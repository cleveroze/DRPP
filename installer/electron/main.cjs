"use strict";

const { app, BrowserWindow, ipcMain, dialog, shell } = require("electron");
const path = require("node:path");
const fs = require("node:fs");
const { installApp, isInstalled, defaultInstallPath, launchApp, APP_VERSION } = require("./install.cjs");

const isPackaged = app.isPackaged;
const RES = isPackaged ? process.resourcesPath : path.join(__dirname, "..", "build");
const UI = path.join(__dirname, "..", "ui");
const APP_ZIP = path.join(RES, "app.zip");
const UNINSTALL_PS1 = path.join(RES, "uninstall.ps1");

let win = null;
let installedPath = null;

function createWindow() {
  win = new BrowserWindow({
    width: 860,
    height: 640,
    frame: false,
    transparent: true,
    resizable: false,
    show: false,
    backgroundColor: "#00000000",
    title: "DRPP Setup",
    webPreferences: {
      preload: path.join(__dirname, "preload.cjs"),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false,
    },
  });

  win.loadFile(path.join(UI, "index.html"));
  win.once("ready-to-show", () => win.show());
  if (!isPackaged) win.webContents.openDevTools({ mode: "detach" });
}

function send(channel, payload) {
  if (win && !win.isDestroyed()) win.webContents.send(channel, payload);
}

ipcMain.handle("setup:init", async () => {
  const installed = await isInstalled();
  let sizeMb = 0;
  try {
    sizeMb = Math.round(fs.statSync(APP_ZIP).size / 1024 / 1024);
  } catch {
    sizeMb = 0;
  }
  return {
    defaultPath: defaultInstallPath(),
    version: APP_VERSION,
    alreadyInstalled: installed,
    sizeMb,
  };
});

ipcMain.handle("setup:browse", async () => {
  const result = await dialog.showOpenDialog(win, {
    title: "Куда установить DRPP",
    properties: ["openDirectory", "createDirectory"],
    defaultPath: defaultInstallPath(),
  });
  return result.canceled ? null : result.filePaths[0];
});

ipcMain.handle("setup:install", async (_event, options) => {
  try {
    const result = await installApp(options || {}, {
      appZip: APP_ZIP,
      uninstallPs1: UNINSTALL_PS1,
      progress: (line, percent) => send("setup:progress", { line, percent }),
    });
    installedPath = result.path;
    return result;
  } catch (error) {
    send("setup:error", { message: String(error.message || error) });
    return { ok: false, error: String(error.message || error) };
  }
});

ipcMain.handle("setup:launch", () => launchApp(installedPath));

ipcMain.handle("setup:close", () => {
  app.quit();
  return true;
});

ipcMain.handle("setup:openFolder", () => {
  shell.openPath(installedPath || defaultInstallPath());
  return true;
});

ipcMain.on("setup:minimize", () => win?.minimize());

app.whenReady().then(createWindow);
app.on("window-all-closed", () => app.quit());
