"use strict";

const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("setup", {
  init: () => ipcRenderer.invoke("setup:init"),
  browse: () => ipcRenderer.invoke("setup:browse"),
  install: (options) => ipcRenderer.invoke("setup:install", options),
  launch: () => ipcRenderer.invoke("setup:launch"),
  close: () => ipcRenderer.invoke("setup:close"),
  openFolder: () => ipcRenderer.invoke("setup:openFolder"),
  minimize: () => ipcRenderer.send("setup:minimize"),
  onProgress: (callback) => {
    const handler = (_event, payload) => callback(payload);
    ipcRenderer.on("setup:progress", handler);
    return () => ipcRenderer.removeListener("setup:progress", handler);
  },
  onError: (callback) => {
    const handler = (_event, payload) => callback(payload);
    ipcRenderer.on("setup:error", handler);
    return () => ipcRenderer.removeListener("setup:error", handler);
  },
});
