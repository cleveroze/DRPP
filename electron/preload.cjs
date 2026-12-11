"use strict";

const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("drpp", {
  bootstrap: () => ipcRenderer.invoke("app:bootstrap"),
  saveState: (state) => ipcRenderer.invoke("store:save", state),
  applyPresence: (preset) => ipcRenderer.invoke("rpc:apply", preset),
  setEnabled: (enabled) => ipcRenderer.invoke("rpc:enabled", enabled),
  resetSession: () => ipcRenderer.invoke("rpc:resetSession"),
  setTheme: (theme) => ipcRenderer.invoke("theme:set", theme),
  setAutostart: (enabled) => ipcRenderer.invoke("autostart:set", enabled),
  sampleVars: () => ipcRenderer.invoke("vars:sample"),
  listAssets: (appId, token) => ipcRenderer.invoke("assets:list", appId, token),
  lookupApp: (appId) => ipcRenderer.invoke("app:lookup", appId),
  exportJSON: (payload) => ipcRenderer.invoke("dialog:export", payload),
  importJSON: () => ipcRenderer.invoke("dialog:import"),
  openExternal: (url) => ipcRenderer.invoke("shell:open", url),
  version: () => ipcRenderer.invoke("app:version"),
  minimize: () => ipcRenderer.send("win:minimize"),
  close: () => ipcRenderer.send("win:close"),
  quit: () => ipcRenderer.send("app:quit"),
  onStatus: (cb) => {
    const handler = (_event, payload) => cb(payload);
    ipcRenderer.on("rpc:status", handler);
    return () => ipcRenderer.removeListener("rpc:status", handler);
  },
  onExternalState: (cb) => {
    const handler = (_event, payload) => cb(payload);
    ipcRenderer.on("state:external", handler);
    return () => ipcRenderer.removeListener("state:external", handler);
  },
});
