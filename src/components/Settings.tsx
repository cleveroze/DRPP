import { motion } from "framer-motion";
import type { ReactNode } from "react";
import type { AppState, Density, Theme, UiStyle } from "../lib/types";
import { ACCENTS } from "../lib/accents";
import { Icon, type IconName } from "./Icons";

function ToggleRow({
  label,
  sub,
  on,
  onChange,
}: {
  label: string;
  sub?: string;
  on: boolean;
  onChange: (next: boolean) => void;
}) {
  return (
    <div className="toggle-row">
      <button className={`toggle ${on ? "on" : ""}`} onClick={() => onChange(!on)} aria-label={label}>
        <span className="toggle-knob" />
      </button>
      <div style={{ minWidth: 0 }}>
        <div className="t-label">{label}</div>
        {sub && <div className="t-sub">{sub}</div>}
      </div>
    </div>
  );
}

function Panel({
  icon,
  title,
  hint,
  children,
}: {
  icon: IconName;
  title: string;
  hint?: string;
  children: ReactNode;
}) {
  return (
    <section className="card settings-panel">
      <div className="card-head">
        <span className="card-icon">
          <Icon name={icon} size={14} />
        </span>
        <span className="card-title">{title}</span>
        {hint && <span className="card-hint">{hint}</span>}
      </div>
      {children}
    </section>
  );
}

const THEMES: { id: Theme; name: string; sub: string }[] = [
  { id: "obsidian", name: "Dark Obsidian", sub: "тёмная" },
  { id: "blush", name: "Soft Pink-White", sub: "светлая" },
  { id: "glass", name: "Glass", sub: "стекло" },
];

const STYLES: { id: UiStyle; name: string; sub: string }[] = [
  { id: "liquid", name: "Liquid Glass", sub: "мягкое стекло, пружины" },
  { id: "fluent", name: "Fluent", sub: "Windows 11, акрил" },
  { id: "material", name: "Material 3", sub: "морфинг форм" },
];

export function Settings({
  settings,
  onPatch,
  onClose,
  version,
}: {
  settings: AppState["settings"];
  onPatch: (patch: Partial<AppState["settings"]>) => void;
  onClose: () => void;
  version: string;
}) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.25 }}
      style={{ display: "flex", flexDirection: "column", gap: 14 }}
    >
      <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
        <button className="btn" onClick={onClose} title="Назад к статусу">
          <Icon name="back" size={14} /> Назад
        </button>
        <div>
          <h2 className="section-title" style={{ marginBottom: 0 }}>
            Настройки
          </h2>
          <p className="section-sub" style={{ marginBottom: 0 }}>
            Внешний вид, поведение и Discord
          </p>
        </div>
      </div>

      <div className="settings-grid">
        <Panel icon="palette" title="Оформление" hint="тема и стиль">
          <div className="label">
            <span>Тема</span>
          </div>
          <div className="choice-row">
            {THEMES.map((theme) => (
              <button
                key={theme.id}
                className={`choice ${settings.theme === theme.id ? "active" : ""}`}
                onClick={() => onPatch({ theme: theme.id })}
              >
                <span className={`theme-thumb ${theme.id}`} />
                <span className="choice-name">{theme.name}</span>
                <span className="choice-sub">{theme.sub}</span>
              </button>
            ))}
          </div>

          <div className="label">
            <span>Стиль интерфейса</span>
          </div>
          <div className="choice-row">
            {STYLES.map((style) => (
              <button
                key={style.id}
                className={`choice ${settings.style === style.id ? "active" : ""}`}
                onClick={() => onPatch({ style: style.id })}
              >
                <span className={`style-thumb ${style.id}`}>
                  <span />
                  <span />
                </span>
                <span className="choice-name">{style.name}</span>
                <span className="choice-sub">{style.sub}</span>
              </button>
            ))}
          </div>

          <div className="label">
            <span>Акцентный цвет</span>
            <span className="counter">{ACCENTS.find((a) => a.id === settings.accent)?.name}</span>
          </div>
          <div className="accent-grid">
            {ACCENTS.map((accent) => (
              <button
                key={accent.id}
                className={`accent-dot ${settings.accent === accent.id ? "active" : ""}`}
                style={{ background: accent.color }}
                title={accent.name}
                onClick={() => onPatch({ accent: accent.id })}
                aria-label={accent.name}
              />
            ))}
          </div>

          <div className="label">
            <span>Плотность</span>
          </div>
          <div className="seg">
            {(
              [
                { id: "comfortable", label: "Свободно" },
                { id: "compact", label: "Компактно" },
              ] as { id: Density; label: string }[]
            ).map((option) => (
              <button
                key={option.id}
                className={`seg-btn ${settings.density === option.id ? "active" : ""}`}
                style={{ position: "relative" }}
                onClick={() => onPatch({ density: option.id })}
              >
                {settings.density === option.id && (
                  <motion.span
                    layoutId="density-thumb"
                    className="seg-thumb"
                    style={{ inset: 0 }}
                    transition={{ type: "spring", stiffness: 520, damping: 38 }}
                  />
                )}
                <span style={{ position: "relative", zIndex: 1 }}>{option.label}</span>
              </button>
            ))}
          </div>

          <div style={{ marginTop: 12 }}>
            <ToggleRow
              on={settings.reduceMotion}
              onChange={(next) => onPatch({ reduceMotion: next })}
              label="Меньше анимаций"
              sub="отключает пружины и переходы"
            />
          </div>
        </Panel>

        <Panel icon="settings" title="Поведение" hint="Windows и трей">
          <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
            <ToggleRow
              on={settings.autostart}
              onChange={(next) => onPatch({ autostart: next })}
              label="Автозапуск с Windows"
              sub="стартует свёрнутым в трей"
            />
            <ToggleRow
              on={settings.minimizeToTray}
              onChange={(next) => onPatch({ minimizeToTray: next })}
              label="Закрывать в трей"
              sub="крестик прячет окно, а не выходит"
            />
            <ToggleRow
              on={settings.startMinimized}
              onChange={(next) => onPatch({ startMinimized: next })}
              label="Стартовать свёрнутым"
              sub="окно не открывается при запуске"
            />
            <ToggleRow
              on={settings.alwaysOnTop}
              onChange={(next) => onPatch({ alwaysOnTop: next })}
              label="Поверх всех окон"
              sub="удобно, когда настраиваешь статус"
            />
          </div>
        </Panel>

        <Panel icon="gamepad" title="Discord RPC" hint="подключение">
          <div className="label">
            <span>Bot Token для ассетов</span>
            <span className="counter">необязательно</span>
          </div>
          <input
            className="input"
            type="password"
            placeholder="токен бота этого приложения"
            value={settings.botToken}
            onChange={(event) => onPatch({ botToken: event.target.value })}
            style={{ fontFamily: "ui-monospace, Consolas, monospace" }}
          />
          <div className="hint">
            Нужен только чтобы подгружать список Art Assets. Хранится локально.
          </div>

          <div className="label">
            <span>Обновление статуса</span>
            <span className="counter">{settings.updateInterval} c</span>
          </div>
          <input
            type="range"
            min={5}
            max={60}
            step={5}
            value={settings.updateInterval}
            onChange={(event) => onPatch({ updateInterval: Number(event.target.value) })}
            style={{ width: "100%", accentColor: "var(--accent)" }}
          />
          <div className="hint">
            Как часто пересчитываются переменные и таймер. Discord принимает не больше 5 обновлений в 20 секунд.
          </div>

          <div style={{ marginTop: 12 }}>
            <ToggleRow
              on={settings.autoReconnect}
              onChange={(next) => onPatch({ autoReconnect: next })}
              label="Переподключаться к Discord"
              sub="если клиент перезапустился"
            />
          </div>
        </Panel>

        <Panel icon="info" title="О программе" hint={`v${version}`}>
          <div className="about-row">
            <span className="about-logo">
              <img src="./logo-128.png" alt="" />
            </span>
            <div>
              <div style={{ fontSize: 13, fontWeight: 700 }}>DRPP — Discord Presence Pro</div>
              <div style={{ fontSize: 10.5, color: "var(--muted)" }}>v{version} · cleveroze · MIT</div>
            </div>
          </div>
          <div style={{ display: "flex", flexDirection: "column", gap: 8, marginTop: 12 }}>
            <button
              className="btn btn-block"
              onClick={() => window.drpp.openExternal("https://github.com/cleveroze/DRPP")}
            >
              <Icon name="external" size={13} /> GitHub репозиторий
            </button>
            <button
              className="btn btn-block"
              onClick={() => window.drpp.openExternal("https://t.me/OtherGramWorks")}
            >
              <Icon name="external" size={13} /> Telegram
            </button>
            <button
              className="btn btn-block btn-danger"
              onClick={() =>
                onPatch({ theme: "obsidian", style: "liquid", accent: "pink", density: "comfortable", reduceMotion: false })
              }
            >
              <Icon name="refresh" size={13} /> Сбросить оформление
            </button>
          </div>
        </Panel>
      </div>
    </motion.div>
  );
}
