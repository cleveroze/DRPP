#!/usr/bin/env node
/**
 * One command to build everything:
 *   node scripts/build-installer.mjs
 *
 * Steps: renderer -> unpacked app -> app.zip -> DRPP-Setup.exe
 */
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const installer = path.join(root, "installer");
const tmp = path.join(root, ".tmp");
fs.mkdirSync(tmp, { recursive: true });

const env = {
  ...process.env,
  TEMP: tmp,
  TMP: tmp,
  ELECTRON_BUILDER_CACHE: path.join(root, ".cache", "builder"),
  ELECTRON_CACHE: path.join(root, ".cache", "electron"),
};

const bin = (name) =>
  process.platform === "win32" ? path.join(root, "node_modules", ".bin", `${name}.cmd`) : path.join(root, "node_modules", ".bin", name);

function step(title, fn) {
  console.log(`\n▸ ${title}`);
  fn();
}

step("renderer build", () => {
  execFileSync(bin("vite"), ["build"], { cwd: root, env, stdio: "inherit", shell: true });
});

step("unpacked app (electron-builder)", () => {
  execFileSync(bin("electron-builder"), ["--win", "dir"], { cwd: root, env, stdio: "inherit", shell: true });
});

step("pack app into installer/build/app.zip", () => {
  const source = path.join(root, "release", "win-unpacked");
  if (!fs.existsSync(source)) throw new Error("release/win-unpacked not found");
  fs.mkdirSync(path.join(installer, "build"), { recursive: true });
  const zipPath = path.join(installer, "build", "app.zip");
  fs.rmSync(zipPath, { force: true });
  execFileSync("tar.exe", ["-a", "-c", "-f", zipPath, "-C", source, "."], { env, stdio: "inherit" });
  const mb = fs.statSync(zipPath).size / 1024 / 1024;
  console.log(`  app.zip: ${mb.toFixed(1)} MB`);
});

step("installer dependencies", () => {
  if (!fs.existsSync(path.join(installer, "node_modules", "adm-zip"))) {
    execFileSync("npm.cmd", ["install", "--no-audit", "--no-fund"], {
      cwd: installer,
      env,
      stdio: "inherit",
      shell: true,
    });
  }
});

step("DRPP-Setup.exe (portable)", () => {
  const installerBin =
    process.platform === "win32"
      ? path.join(installer, "node_modules", ".bin", "electron-builder.cmd")
      : path.join(installer, "node_modules", ".bin", "electron-builder");
  execFileSync(installerBin, ["--win", "portable"], { cwd: installer, env, stdio: "inherit", shell: true });
  const exe = path.join(installer, "release", "DRPP-Setup.exe");
  if (!fs.existsSync(exe)) throw new Error("DRPP-Setup.exe not found");
  console.log(`\n✓ ${exe} (${(fs.statSync(exe).size / 1024 / 1024).toFixed(1)} MB)`);
});
