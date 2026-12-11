"use strict";

const os = require("node:os");
const { execFile } = require("node:child_process");

const PS_FOREGROUND = [
  "Add-Type -Namespace Drpp -Name Win -MemberDefinition '[DllImport(\"user32.dll\")] public static extern System.IntPtr GetForegroundWindow();",
  "[DllImport(\"user32.dll\", CharSet=CharSet.Unicode)] public static extern int GetWindowText(System.IntPtr h, System.Text.StringBuilder s, int n);",
  "[DllImport(\"user32.dll\")] public static extern uint GetWindowThreadProcessId(System.IntPtr h, out uint pid);';",
  "$h=[Drpp.Win]::GetForegroundWindow();",
  "$sb=New-Object System.Text.StringBuilder 512;",
  "[void][Drpp.Win]::GetWindowText($h,$sb,512);",
  "$procId=0; [void][Drpp.Win]::GetWindowThreadProcessId($h,[ref]$procId);",
  "$p=Get-Process -Id $procId -ErrorAction SilentlyContinue;",
  "$title=$sb.ToString().Trim();",
  "if($p){ \"$($p.ProcessName)|$title\" } else { \"|$title\" }",
].join(" ");

class VarsSampler {
  constructor() {
    this.lastCpus = this.snapshotCpus();
    this.activeWindow = "";
    this.activeAt = 0;
    this.pending = false;
    this.user = "";
  }

  snapshotCpus() {
    return os.cpus().map((cpu) => ({ ...cpu.times }));
  }

  cpuPercent() {
    const current = this.snapshotCpus();
    let idle = 0;
    let total = 0;
    for (let i = 0; i < current.length && i < this.lastCpus.length; i++) {
      const prev = this.lastCpus[i];
      const cur = current[i];
      const idleDelta = cur.idle - prev.idle;
      const totalDelta =
        cur.user - prev.user +
        cur.nice - prev.nice +
        cur.sys - prev.sys +
        cur.irq - prev.irq +
        cur.idle - prev.idle;
      idle += Math.max(0, idleDelta);
      total += Math.max(0, totalDelta);
    }
    this.lastCpus = current;
    if (total <= 0) return 0;
    return Math.round(Math.max(0, Math.min(100, (1 - idle / total) * 100)));
  }

  ramPercent() {
    const total = os.totalmem();
    const free = os.freemem();
    return Math.round(((total - free) / total) * 100);
  }

  clock() {
    const d = new Date();
    return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
  }

  refreshActiveWindow() {
    if (this.pending || Date.now() - this.activeAt < 4000) return;
    this.pending = true;
    execFile(
      "powershell.exe",
      ["-NoProfile", "-NonInteractive", "-WindowStyle", "Hidden", "-Command", PS_FOREGROUND],
      { windowsHide: true, timeout: 5000 },
      (error, stdout) => {
        this.pending = false;
        this.activeAt = Date.now();
        if (error || !stdout) return;
        const line = String(stdout).trim().split(/\r?\n/)[0] || "";
        const [processName, ...rest] = line.split("|");
        const title = rest.join("|").trim();
        if (!processName) return;
        this.activeWindow = title ? `${processName.trim()} — ${title.slice(0, 40)}` : processName.trim();
      }
    );
  }

  sample() {
    this.refreshActiveWindow();
    return {
      time: this.clock(),
      cpu: `${this.cpuPercent()}%`,
      ram: `${this.ramPercent()}%`,
      active_window: this.activeWindow || "Рабочий стол",
      user: this.user,
    };
  }
}

module.exports = { VarsSampler };
