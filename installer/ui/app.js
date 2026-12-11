"use strict";

const dict = {
  ru: {
    subtitle: "Discord Presence Pro",
    mb: "МБ",
    setupTitle: "Установка",
    installPath: "Папка установки",
    browse: "Обзор…",
    desktopShortcut: "Ярлык на рабочем столе",
    startMenu: "Добавить в меню «Пуск»",
    autostart: "Запускать DRPP вместе с Windows",
    install: "Установить",
    fine: "Устанавливается в профиль пользователя, права администратора не нужны.",
    upgrade: "Найдена предыдущая версия — файлы будут обновлены.",
    installing: "Устанавливаем DRPP",
    preparing: "Подготовка…",
    stageExtract: "Распаковка файлов…",
    stageShortcuts: "Создание ярлыков…",
    stageRegistry: "Регистрация в системе…",
    stageAutostart: "Настройка автозапуска…",
    stageFinishing: "Завершаем…",
    doneTitle: "Готово!",
    doneSub: "DRPP установлен и готов менять твой статус в Discord.",
    runNow: "Запустить DRPP сейчас",
    openFolder: "Открыть папку",
    finish: "Завершить",
    errorTitle: "Не получилось",
    back: "Назад",
    retry: "Повторить",
    close: "Закрыть",
    perk1: "Прямой Discord RPC — без ботов и токенов",
    perk2: "Пресеты, импорт и экспорт JSON",
    perk3: "Три темы, трей и автозапуск",
  },
  en: {
    subtitle: "Discord Presence Pro",
    mb: "MB",
    setupTitle: "Setup",
    installPath: "Install folder",
    browse: "Browse…",
    desktopShortcut: "Desktop shortcut",
    startMenu: "Add to Start menu",
    autostart: "Start DRPP with Windows",
    install: "Install",
    fine: "Installs into your user profile — no administrator rights required.",
    upgrade: "Previous version found — files will be updated.",
    installing: "Installing DRPP",
    preparing: "Preparing…",
    stageExtract: "Extracting files…",
    stageShortcuts: "Creating shortcuts…",
    stageRegistry: "Registering in Windows…",
    stageAutostart: "Configuring autostart…",
    stageFinishing: "Finishing…",
    doneTitle: "All done!",
    doneSub: "DRPP is installed and ready to change your Discord status.",
    runNow: "Launch DRPP now",
    openFolder: "Open folder",
    finish: "Finish",
    errorTitle: "Something went wrong",
    back: "Back",
    retry: "Retry",
    close: "Close",
    perk1: "Direct Discord RPC — no bots, no tokens",
    perk2: "Presets with JSON import & export",
    perk3: "Three themes, tray and autostart",
  },
};

let lang = "ru";
let version = "1.0.0";
let installing = false;
let currentPercent = 0;
const logLines = [];

// Browser preview fallback; the real installer injects window.setup via preload.
const api = window.setup || {
  init: async () => ({
    defaultPath: "C:\\Users\\you\\AppData\\Local\\Programs\\DRPP",
    version: "1.0.0",
    alreadyInstalled: false,
    sizeMb: 96,
  }),
  browse: async () => null,
  install: async () => ({ ok: true, path: "C:\\Users\\you\\AppData\\Local\\Programs\\DRPP" }),
  launch: async () => {},
  close: () => {},
  openFolder: () => {},
  minimize: () => {},
  onProgress: () => () => {},
  onError: () => () => {},
};

const $ = (selector) => document.querySelector(selector);
const t = (key) => dict[lang][key] ?? key;

function applyLang() {
  document.querySelectorAll("[data-i18n]").forEach((node) => {
    node.textContent = t(node.dataset.i18n);
  });
  document.querySelectorAll(".lang button").forEach((button) => {
    button.classList.toggle("active", button.dataset.lang === lang);
  });
  document.documentElement.lang = lang;
  updateStage(currentPercent);
}

function show(step) {
  document.querySelectorAll(".step").forEach((node) => node.classList.remove("active"));
  $(`#step-${step}`).classList.add("active");
}

function updateStage(percent) {
  const key =
    percent >= 100
      ? "stageFinishing"
      : percent >= 96
        ? "stageAutostart"
        : percent >= 89
          ? "stageRegistry"
          : percent >= 80
            ? "stageShortcuts"
            : percent >= 8
              ? "stageExtract"
              : "preparing";
  const node = $("#stage");
  if (node) node.textContent = t(key);
}

function setProgress({ line, percent }) {
  currentPercent = Math.max(currentPercent, Math.min(100, Number(percent) || 0));
  $("#barFill").style.width = `${currentPercent}%`;
  $("#percent").textContent = `${currentPercent}%`;

  if (line && line.trim()) {
    logLines.push(line.trim());
    while (logLines.length > 7) logLines.shift();
    $("#log").innerHTML = logLines.map((item) => `<div>${escapeHtml(item)}</div>`).join("");
  }

  updateStage(currentPercent);
}

function escapeHtml(value) {
  return value.replace(/[&<>"]/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[ch]);
}

function gatherOptions() {
  return {
    path: $("#path").value.trim(),
    desktopShortcut: $("#desktop").checked,
    startMenuShortcut: $("#startmenu").checked,
    autostart: $("#autostart").checked,
  };
}

async function runInstall() {
  if (installing) return;
  const options = gatherOptions();
  if (!options.path) return;

  installing = true;
  currentPercent = 0;
  logLines.length = 0;
  $("#log").innerHTML = "";
  $("#barFill").style.width = "0%";
  $("#percent").textContent = "0%";
  $("#closeX").disabled = true;
  show("progress");
  updateStage(0);

  $("#install").disabled = true;
  const result = await api.install(options);
  $("#install").disabled = false;
  installing = false;
  $("#closeX").disabled = false;

  if (!result || !result.ok) {
    $("#errorText").textContent = (result && result.error) || t("errorTitle");
    show("error");
    return;
  }

  $("#donePath").textContent = result.path;
  $("#donePath").title = result.path;
  show("done");
}

async function finish() {
  if ($("#runNow").checked) await api.launch();
  api.close();
}

async function init() {
  const info = await api.init();
  version = info.version || "1.0.0";
  $("#version").textContent = version;
  $("#sizeLabel").textContent = `~${info.sizeMb || 0}`;
  $("#path").value = info.defaultPath;
  if (info.alreadyInstalled) $("#upgradeNote").classList.remove("hidden");

  applyLang();

  document.querySelectorAll(".lang button").forEach((button) => {
    button.addEventListener("click", () => {
      lang = button.dataset.lang;
      applyLang();
    });
  });

  $("#browse").addEventListener("click", async () => {
    const selected = await api.browse();
    if (selected) $("#path").value = selected;
  });

  $("#install").addEventListener("click", runInstall);
  $("#retry").addEventListener("click", runInstall);
  $("#back").addEventListener("click", () => show("welcome"));
  $("#finish").addEventListener("click", finish);
  $("#openFolder").addEventListener("click", () => api.openFolder());
  $("#closeX").addEventListener("click", () => {
    if (!installing) api.close();
  });

  $("#path").addEventListener("keydown", (event) => {
    if (event.key === "Enter") runInstall();
  });

  api.onProgress(setProgress);
  api.onError(({ message }) => {
    $("#errorText").textContent = message;
    show("error");
  });
}

init();
