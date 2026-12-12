"use strict";

const path = require("node:path");
const nodeFs = require("node:fs");
const { execFile, spawn } = require("node:child_process");
const AdmZip = require("adm-zip");

// Electron patches fs so that any path ending in ".asar" is treated as an
// archive. Extracting resources/app.asar through it fails with
// "Invalid package". original-fs bypasses the asar layer entirely.
let fs = nodeFs;
try {
  fs = require("original-fs");
} catch {
  fs = nodeFs;
}

const APP_VERSION = "1.1.1";
const PUBLISHER = "cleveroze";
const UNINSTALL_KEY = "HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Uninstall\\DRPP";
const RUN_KEY = "HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Run";

function defaultInstallPath() {
  const local = process.env.LOCALAPPDATA || path.join(process.env.USERPROFILE || "", "AppData", "Local");
  return path.join(local, "Programs", "DRPP");
}

function psString(value) {
  return `'${String(value).replace(/'/g, "''")}'`;
}

function runReg(args) {
  return new Promise((resolve) => {
    execFile("reg.exe", args, { windowsHide: true }, (error) => resolve(!error));
  });
}

function runPowerShell(args) {
  return new Promise((resolve) => {
    execFile(
      "powershell.exe",
      ["-NoProfile", "-NonInteractive", "-ExecutionPolicy", "Bypass", "-WindowStyle", "Hidden", ...args],
      { windowsHide: true, timeout: 60000 },
      (error) => resolve(!error)
    );
  });
}

async function createShortcut(linkPath, targetPath, iconPath, description, args) {
  const script = [
    "$ws = New-Object -ComObject WScript.Shell",
    `$s = $ws.CreateShortcut(${psString(linkPath)})`,
    `$s.TargetPath = ${psString(targetPath)}`,
    `$s.WorkingDirectory = ${psString(path.dirname(targetPath))}`,
    args ? `$s.Arguments = ${psString(args)}` : "",
    iconPath ? `$s.IconLocation = ${psString(iconPath)}` : "",
    description ? `$s.Description = ${psString(description)}` : "",
    "$s.Save()",
  ]
    .filter(Boolean)
    .join("\r\n");
  const tmp = path.join(process.env.TEMP || process.cwd(), `drpp-shortcut-${Date.now()}-${Math.random().toString(16).slice(2)}.ps1`);
  fs.writeFileSync(tmp, script, "utf8");
  try {
    return await runPowerShell(["-File", tmp]);
  } finally {
    try {
      fs.unlinkSync(tmp);
    } catch {
      /* ignore */
    }
  }
}

function isWritable(dir) {
  try {
    fs.mkdirSync(dir, { recursive: true });
    const probe = path.join(dir, `.drpp-write-${Date.now()}`);
    fs.writeFileSync(probe, "ok");
    fs.unlinkSync(probe);
    return true;
  } catch {
    return false;
  }
}

function isInstalled() {
  return new Promise((resolve) => {
    execFile("reg.exe", ["query", UNINSTALL_KEY], { windowsHide: true }, (error) => resolve(!error));
  });
}

/** Closes a running DRPP before overwriting its files. */
function stopRunningApp() {
  return new Promise((resolve) => {
    execFile("taskkill.exe", ["/F", "/IM", "DRPP.exe", "/T"], { windowsHide: true }, () => {
      setTimeout(resolve, 500);
    });
  });
}

function friendlyWriteError(error) {
  const code = error && error.code;
  if (code === "EBUSY" || code === "EPERM" || code === "EACCES") {
    return new Error(
      "Файлы заняты: похоже, DRPP ещё запущен или их сканирует антивирус. Закрой DRPP и нажми «Повторить»."
    );
  }
  return error;
}

async function writeFileWithRetry(destination, data, attempts = 6) {
  for (let attempt = 0; attempt < attempts; attempt += 1) {
    try {
      fs.writeFileSync(destination, data);
      return;
    } catch (error) {
      const retryable = ["EBUSY", "EPERM", "EACCES"].includes(error.code);
      if (!retryable || attempt === attempts - 1) throw friendlyWriteError(error);
      await new Promise((resolve) => setTimeout(resolve, 350));
    }
  }
}

async function installApp(options, context) {
  const progress = context?.progress || (() => {});
  const appZip = context?.appZip;
  const uninstallSource = context?.uninstallPs1;
  const target = path.resolve(options.path || defaultInstallPath());
  const dryRun = Boolean(options.dryRun);

  if (!target || target === path.parse(target).root) throw new Error("Выбери папку для установки");
  if (!appZip || !fs.existsSync(appZip)) throw new Error("Не найден app.zip рядом с установщиком");
  if (!isWritable(target)) {
    throw new Error("Нет прав на запись в эту папку. Выбери другую папку или запусти установщик от администратора.");
  }

  progress("Закрываем запущенный DRPP…", 3);
  await stopRunningApp();

  progress("Проверка папки установки…", 5);
  await new Promise((resolve) => setTimeout(resolve, 150));

  progress("Распаковка файлов…", 8);
  try {
    fs.rmSync(path.join(target, "resources", "app.asar"), { force: true });
  } catch {
    /* the app may still be running — extraction will report it below */
  }
  const zip = new AdmZip(appZip);
  const entries = zip.getEntries();
  let written = 0;

  for (const entry of entries) {
    const destination = path.join(target, entry.entryName);
    if (!destination.startsWith(target + path.sep) && destination !== target) continue;
    if (entry.isDirectory) {
      fs.mkdirSync(destination, { recursive: true });
    } else {
      fs.mkdirSync(path.dirname(destination), { recursive: true });
      await writeFileWithRetry(destination, entry.getData());
    }
    written += 1;
    if (written % 60 === 0 || written === entries.length) {
      progress(`  ${entry.entryName}`, 8 + Math.round((written / entries.length) * 68));
    }
  }

  const exe = path.join(target, "DRPP.exe");
  if (!fs.existsSync(exe)) throw new Error("Распаковка неполная: не найден DRPP.exe");

  const asar = path.join(target, "resources", "app.asar");
  if (!fs.existsSync(asar) || fs.statSync(asar).size < 1_000_000) {
    throw new Error("Файлы распаковались не полностью. Закрой DRPP и антивирусную проверку, затем повтори.");
  }

  progress("Установка деинсталлятора…", 79);
  const uninstallPs = path.join(target, "uninstall.ps1");
  if (uninstallSource && fs.existsSync(uninstallSource)) {
    fs.copyFileSync(uninstallSource, uninstallPs);
  }

  if (options.startMenuShortcut !== false) {
    progress("Добавление в меню Пуск…", 85);
    if (!dryRun) {
      const startMenu = path.join(process.env.APPDATA || "", "Microsoft", "Windows", "Start Menu", "Programs");
      await createShortcut(path.join(startMenu, "DRPP.lnk"), exe, `${exe},0`, "DRPP — Discord Presence Pro");
      if (fs.existsSync(uninstallPs)) {
        await createShortcut(
          path.join(startMenu, "Удалить DRPP.lnk"),
          "powershell.exe",
          "",
          "Удалить DRPP",
          `-NoProfile -ExecutionPolicy Bypass -WindowStyle Hidden -File "${uninstallPs}"`
        );
      }
    }
  }

  if (options.desktopShortcut !== false) {
    progress("Создание ярлыка на рабочем столе…", 89);
    if (!dryRun) {
      await createShortcut(
        path.join(process.env.USERPROFILE || "", "Desktop", "DRPP.lnk"),
        exe,
        `${exe},0`,
        "DRPP — Discord Presence Pro"
      );
    }
  }

  progress("Регистрация в «Приложениях и возможностях»…", 93);
  const sizeKb = Math.round(entries.reduce((sum, entry) => sum + (entry.header.size || 0), 0) / 1024);
  if (!dryRun) {
    await runReg(["add", UNINSTALL_KEY, "/v", "DisplayName", "/t", "REG_SZ", "/d", "DRPP — Discord Presence Pro", "/f"]);
    await runReg(["add", UNINSTALL_KEY, "/v", "DisplayVersion", "/t", "REG_SZ", "/d", APP_VERSION, "/f"]);
    await runReg(["add", UNINSTALL_KEY, "/v", "Publisher", "/t", "REG_SZ", "/d", PUBLISHER, "/f"]);
    await runReg(["add", UNINSTALL_KEY, "/v", "InstallLocation", "/t", "REG_SZ", "/d", target, "/f"]);
    await runReg(["add", UNINSTALL_KEY, "/v", "DisplayIcon", "/t", "REG_SZ", "/d", `${exe},0`, "/f"]);
    await runReg([
      "add",
      UNINSTALL_KEY,
      "/v",
      "UninstallString",
      "/t",
      "REG_SZ",
      "/d",
      `powershell.exe -NoProfile -ExecutionPolicy Bypass -WindowStyle Hidden -File "${uninstallPs}"`,
      "/f",
    ]);
    await runReg(["add", UNINSTALL_KEY, "/v", "EstimatedSize", "/t", "REG_DWORD", "/d", String(sizeKb), "/f"]);
    await runReg(["add", UNINSTALL_KEY, "/v", "NoModify", "/t", "REG_DWORD", "/d", "1", "/f"]);
    await runReg(["add", UNINSTALL_KEY, "/v", "NoRepair", "/t", "REG_DWORD", "/d", "1", "/f"]);

    if (options.autostart) {
      await runReg(["add", RUN_KEY, "/v", "DRPP", "/t", "REG_SZ", "/d", `"${exe}" --hidden`, "/f"]);
    } else {
      await runReg(["delete", RUN_KEY, "/v", "DRPP", "/f"]);
    }
  }

  progress("Готово", 100);
  return { ok: true, path: target };
}

function launchApp(target) {
  const exe = path.join(target || defaultInstallPath(), "DRPP.exe");
  if (!fs.existsSync(exe)) return false;
  spawn(exe, [], { detached: true, stdio: "ignore" }).unref();
  return true;
}

module.exports = {
  installApp,
  isInstalled,
  defaultInstallPath,
  createShortcut,
  launchApp,
  UNINSTALL_KEY,
  RUN_KEY,
  APP_VERSION,
};
