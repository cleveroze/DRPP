"use strict";

const net = require("node:net");
const { EventEmitter } = require("node:events");

const OP = { HANDSHAKE: 0, FRAME: 1, CLOSE: 2, PING: 3, PONG: 4 };

/**
 * Minimal Discord Rich Presence client that talks to the local Discord IPC
 * socket directly (no discord-rpc dependency, no bot tokens).
 */
class DiscordRPC extends EventEmitter {
  constructor() {
    super();
    this.socket = null;
    this.clientId = null;
    this.ready = false;
    this.stopped = true;
    this.retryTimer = null;
    this.buffer = Buffer.alloc(0);
    this.pending = new Map();
    this.lastActivity = null;
    this.nonce = 0;
    this.autoReconnect = true;
  }

  start(clientId) {
    if (this.clientId === clientId && !this.stopped) return;
    this.clientId = clientId;
    this.stopped = false;
    this.lastActivity = null;
    this.clearRetry();
    if (this.socket) this.destroy();
    this.tryConnect(0);
  }

  stop() {
    this.stopped = true;
    this.clearRetry();
    this.destroy();
    this.emit("status", { state: "off" });
  }

  clearRetry() {
    if (this.retryTimer) {
      clearTimeout(this.retryTimer);
      this.retryTimer = null;
    }
  }

  destroy() {
    this.ready = false;
    if (this.socket) {
      try {
        this.socket.removeAllListeners();
        this.socket.destroy();
      } catch {
        /* ignore */
      }
      this.socket = null;
    }
  }

  scheduleRetry(ms = 4000) {
    if (this.stopped || this.retryTimer || !this.autoReconnect) return;
    this.retryTimer = setTimeout(() => {
      this.retryTimer = null;
      this.tryConnect(0);
    }, ms);
  }

  tryConnect(index) {
    if (this.stopped) return;
    if (index > 9) {
      this.emit("status", { state: "waiting", message: "Discord не запущен" });
      this.scheduleRetry(5000);
      return;
    }
    const pipe = `\\\\.\\pipe\\discord-ipc-${index}`;
    const socket = net.createConnection(pipe);
    let settled = false;

    const onFail = () => {
      if (settled) return;
      settled = true;
      socket.removeAllListeners();
      socket.destroy();
      this.tryConnect(index + 1);
    };

    socket.once("connect", () => {
      if (settled) return;
      settled = true;
      socket.removeAllListeners("error");
      this.attach(socket);
    });
    socket.once("error", onFail);
    socket.setTimeout(1500, onFail);
  }

  attach(socket) {
    this.socket = socket;
    this.buffer = Buffer.alloc(0);
    socket.setTimeout(0);
    socket.setNoDelay(true);

    socket.on("data", (chunk) => this.onData(chunk));
    socket.on("close", () => this.onClose());
    socket.on("error", () => this.onClose());

    this.send(OP.HANDSHAKE, { v: 1, client_id: this.clientId });
    this.emit("status", { state: "connecting" });
  }

  onClose() {
    const wasReady = this.ready;
    this.ready = false;
    this.socket = null;
    this.buffer = Buffer.alloc(0);
    if (!this.stopped) {
      this.emit("status", { state: "waiting", message: "Discord закрыт или перезапускается" });
      if (this.autoReconnect) this.scheduleRetry(4000);
    } else if (wasReady) {
      this.emit("status", { state: "off" });
    }
  }

  onData(chunk) {
    this.buffer = Buffer.concat([this.buffer, chunk]);
    while (this.buffer.length >= 8) {
      const op = this.buffer.readUInt32LE(0);
      const len = this.buffer.readUInt32LE(4);
      if (this.buffer.length < 8 + len) break;
      const payload = this.buffer.subarray(8, 8 + len).toString("utf8");
      this.buffer = this.buffer.subarray(8 + len);
      this.handlePacket(op, payload);
    }
  }

  handlePacket(op, raw) {
    let msg;
    try {
      msg = JSON.parse(raw);
    } catch {
      return;
    }
    if (op === OP.PING) {
      this.send(OP.PONG, msg);
      return;
    }
    if (msg.nonce && this.pending.has(msg.nonce)) {
      const { resolve, reject } = this.pending.get(msg.nonce);
      this.pending.delete(msg.nonce);
      if (msg.evt === "ERROR") reject(new Error(msg.data?.message || "Discord RPC error"));
      else resolve(msg.data);
    }
    if (msg.cmd === "DISPATCH" && msg.evt === "READY") {
      this.ready = true;
      this.emit("status", { state: "connected", user: msg.data?.user || null });
      if (this.lastActivity) this.pushActivity(this.lastActivity);
    }
    if (msg.evt === "ERROR") {
      this.emit("error", new Error(msg.data?.message || "Discord RPC error"));
    }
  }

  send(op, data) {
    if (!this.socket) return;
    const json = Buffer.from(JSON.stringify(data), "utf8");
    const frame = Buffer.alloc(8 + json.length);
    frame.writeUInt32LE(op, 0);
    frame.writeUInt32LE(json.length, 4);
    json.copy(frame, 8);
    try {
      this.socket.write(frame);
    } catch {
      this.onClose();
    }
  }

  request(cmd, args) {
    return new Promise((resolve, reject) => {
      if (!this.socket || !this.ready) return reject(new Error("not connected"));
      const nonce = `${++this.nonce}-${Date.now()}`;
      this.pending.set(nonce, { resolve, reject });
      setTimeout(() => {
        if (this.pending.delete(nonce)) reject(new Error("timeout"));
      }, 5000);
      this.send(OP.FRAME, { cmd, args, nonce });
    });
  }

  pushActivity(activity) {
    return this.request("SET_ACTIVITY", { pid: process.pid, activity }).catch(() => {});
  }

  setActivity(activity) {
    this.lastActivity = activity;
    if (!this.ready) return Promise.resolve();
    return this.pushActivity(activity);
  }

  clearActivity() {
    this.lastActivity = null;
    if (!this.ready) return Promise.resolve();
    return this.request("SET_ACTIVITY", { pid: process.pid }).catch(() => {});
  }
}

module.exports = { DiscordRPC };
