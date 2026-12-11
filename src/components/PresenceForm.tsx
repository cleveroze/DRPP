import { useRef, useState } from "react";
import { motion } from "framer-motion";
import type { Preset, TimeMode, Vars } from "../lib/types";
import { isUrl, typeLabels } from "../lib/presets";
import { Icon, type IconName } from "./Icons";

type LookupState = { loading: boolean; name?: string; error?: string };

function Seg<T extends string | number>({
  value,
  options,
  onChange,
  id,
}: {
  value: T;
  options: { value: T; label: string }[];
  onChange: (value: T) => void;
  id: string;
}) {
  return (
    <div className="seg">
      {options.map((option) => {
        const active = option.value === value;
        return (
          <button
            key={String(option.value)}
            className={`seg-btn ${active ? "active" : ""}`}
            onClick={() => onChange(option.value)}
            style={{ position: "relative" }}
          >
            {active && (
              <motion.span
                layoutId={id}
                className="seg-thumb"
                style={{ inset: 0 }}
                transition={{ type: "spring", stiffness: 520, damping: 38 }}
              />
            )}
            <span style={{ position: "relative", zIndex: 1 }}>{option.label}</span>
          </button>
        );
      })}
    </div>
  );
}

function Toggle({
  on,
  onChange,
  label,
  sub,
}: {
  on: boolean;
  onChange: (next: boolean) => void;
  label: string;
  sub?: string;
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

function Card({
  icon,
  title,
  hint,
  children,
}: {
  icon: IconName;
  title: string;
  hint?: string;
  children: React.ReactNode;
}) {
  return (
    <motion.section
      className="card"
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.25 }}
    >
      <div className="card-head">
        <span className="card-icon">
          <Icon name={icon} size={14} />
        </span>
        <span className="card-title">{title}</span>
        {hint && <span className="card-hint">{hint}</span>}
      </div>
      {children}
    </motion.section>
  );
}

export function PresenceForm({
  preset,
  setPreset,
  enabled,
  onToggleEnabled,
  lookup,
  onLookup,
  onOpenHelp,
  onOpenAssets,
  onResetSession,
  assetUrls,
  vars,
}: {
  preset: Preset;
  setPreset: (next: Preset) => void;
  enabled: boolean;
  onToggleEnabled: (next: boolean) => void;
  lookup: LookupState;
  onLookup: () => void;
  onOpenHelp: () => void;
  onOpenAssets: (target: "large" | "small") => void;
  onResetSession: () => void;
  assetUrls: Record<string, string>;
  vars: Vars;
}) {
  const [focused, setFocused] = useState<"details" | "state">("details");
  const detailsRef = useRef<HTMLTextAreaElement>(null);
  const stateRef = useRef<HTMLTextAreaElement>(null);

  const patch = (updates: Partial<Preset>) => setPreset({ ...preset, ...updates });

  const insertVar = (token: string) => {
    const target = focused === "state" ? "state" : "details";
    const current = preset[target];
    if (current.length + token.length > 128) return;
    const next = `${current}${current && !current.endsWith(" ") ? " " : ""}${token}`;
    patch({ [target]: next } as Partial<Preset>);
    const ref = target === "details" ? detailsRef : stateRef;
    requestAnimationFrame(() => ref.current?.focus());
  };

  const elapsedHours = Math.floor(preset.time.elapsedMinutes / 60);
  const elapsedMins = preset.time.elapsedMinutes % 60;

  const setElapsed = (hours: number, minutes: number) => {
    const total = Math.max(0, Math.round(hours) * 60 + Math.round(minutes));
    patch({
      time: {
        ...preset.time,
        mode: "elapsed",
        elapsedMinutes: total,
        anchorStart: Math.floor(Date.now() / 1000) - total * 60,
      },
    });
  };

  const setCountdown = (minutes: number) => {
    const value = Math.max(1, Math.round(minutes));
    patch({
      time: {
        ...preset.time,
        mode: "countdown",
        countdownMinutes: value,
        anchorEnd: Math.floor(Date.now() / 1000) + value * 60,
      },
    });
  };

  const setMode = (mode: TimeMode) => {
    if (mode === "elapsed") return setElapsed(elapsedHours, elapsedMins || 30);
    if (mode === "countdown") return setCountdown(preset.time.countdownMinutes || 60);
    if (mode === "since") onResetSession();
    patch({ time: { ...preset.time, mode } });
  };

  const imagePreview = (value: string) => {
    if (!value) return "";
    if (/^https?:\/\//i.test(value)) return value;
    return assetUrls[value] || "";
  };

  const updateButton = (index: number, field: "label" | "url", value: string) => {
    const items = preset.buttons.items.map((item, i) => (i === index ? { ...item, [field]: value } : item));
    patch({ buttons: { ...preset.buttons, items } });
  };

  return (
    <div className="form-col">
      <Card icon="shield" title="Подключение" hint={lookup.name ? lookup.name : undefined}>
        <div className="label">
          <span>Application ID</span>
          <span className="counter">{preset.appId.length}/20</span>
        </div>
        <div style={{ display: "flex", gap: 8 }}>
          <input
            className={`input ${lookup.error ? "error" : ""}`}
            placeholder="1234567890123456789"
            value={preset.appId}
            inputMode="numeric"
            style={{ fontFamily: "ui-monospace, Consolas, monospace", letterSpacing: "0.03em" }}
            onChange={(e) => patch({ appId: e.target.value.replace(/\D/g, "").slice(0, 20) })}
          />
          <button
            className="btn"
            onClick={onLookup}
            disabled={lookup.loading || preset.appId.length < 17}
            style={{ flex: "0 0 auto" }}
          >
            {lookup.loading ? <Icon name="refresh" size={13} /> : <Icon name="check" size={13} />}
            Проверить
          </button>
        </div>
        <div className="hint">
          {lookup.error ? (
            <span style={{ color: "#ff8d8f" }}>{lookup.error}</span>
          ) : lookup.name ? (
            <span style={{ color: "#57f287" }}>Приложение найдено: {lookup.name}</span>
          ) : (
            <>
              Где взять ID:{" "}
              <a onClick={onOpenHelp}>как создать App ID за 30 секунд →</a>
            </>
          )}
        </div>

        <div style={{ marginTop: 12 }}>
          <Toggle
            on={enabled}
            onChange={onToggleEnabled}
            label="Rich Presence включён"
            sub="статус отправляется в Discord прямо сейчас"
          />
        </div>
      </Card>

      <Card icon="sparkles" title="Активность">
        <div className="label">
          <span>Activity Name</span>
          <span className="counter">необязательно</span>
        </div>
        <input
          className="input"
          placeholder="DRPP"
          maxLength={128}
          value={preset.activityName}
          onChange={(e) => patch({ activityName: e.target.value })}
        />
        <div className="hint">
          В списке друзей Discord подставляет имя приложения из Developer Portal. Это поле задаёт
          подпись в превью и отправляется как запасное имя.
        </div>

        <div className="label">
          <span>Тип активности</span>
        </div>
        <Seg
          id={`type-${preset.id}`}
          value={preset.type}
          onChange={(value) => patch({ type: value })}
          options={[
            { value: 0, label: "Играет" },
            { value: 2, label: "Слушает" },
            { value: 3, label: "Смотрит" },
            { value: 5, label: "Соревнуется" },
          ]}
        />

        <div className="label">
          <span>Details · верхняя строка</span>
          <span className="counter">{preset.details.length}/128</span>
        </div>
        <textarea
          ref={detailsRef}
          className="textarea"
          placeholder="Просто чиллю в DRPP"
          maxLength={128}
          value={preset.details}
          onFocus={() => setFocused("details")}
          onChange={(e) => patch({ details: e.target.value })}
        />

        <div className="label">
          <span>State · нижняя строка</span>
          <span className="counter">{preset.state.length}/128</span>
        </div>
        <textarea
          ref={stateRef}
          className="textarea"
          placeholder="Discord Presence Pro"
          maxLength={128}
          value={preset.state}
          onFocus={() => setFocused("state")}
          onChange={(e) => patch({ state: e.target.value })}
        />

        <div style={{ marginTop: 10 }}>
          <Toggle
            on={preset.useVariables}
            onChange={(next) => patch({ useVariables: next })}
            label="Динамические переменные"
            sub="подставляются при каждой отправке"
          />
        </div>

        {preset.useVariables && (
          <>
            <div className="chip-row">
              {["{time}", "{cpu}", "{ram}", "{active_window}"].map((token) => (
                <button key={token} className="chip" onClick={() => insertVar(token)}>
                  {token}
                </button>
              ))}
            </div>
            <div className="hint">
              Сейчас: {vars.time} · CPU {vars.cpu} · RAM {vars.ram} · {vars.active_window}
            </div>
          </>
        )}
      </Card>

      <Card icon="clock" title="Время">
        <Seg
          id={`time-${preset.id}`}
          value={preset.time.mode}
          onChange={setMode}
          options={[
            { value: "since", label: "С запуска" },
            { value: "elapsed", label: "Наиграно" },
            { value: "countdown", label: "Отсчёт" },
            { value: "none", label: "Без таймера" },
          ]}
        />

        {preset.time.mode === "elapsed" && (
          <>
            <div className="label">
              <span>Уже наиграно</span>
              <span className="counter">таймер продолжит тикать</span>
            </div>
            <div className="row">
              <div>
                <input
                  className="input"
                  type="number"
                  min={0}
                  max={8760}
                  value={elapsedHours}
                  onChange={(e) => setElapsed(Number(e.target.value) || 0, elapsedMins)}
                />
                <div className="hint" style={{ marginTop: 3 }}>часов</div>
              </div>
              <div>
                <input
                  className="input"
                  type="number"
                  min={0}
                  max={59}
                  value={elapsedMins}
                  onChange={(e) => setElapsed(elapsedHours, Number(e.target.value) || 0)}
                />
                <div className="hint" style={{ marginTop: 3 }}>минут</div>
              </div>
            </div>
          </>
        )}

        {preset.time.mode === "countdown" && (
          <>
            <div className="label">
              <span>Обратный отсчёт</span>
              <span className="counter">минут до конца</span>
            </div>
            <input
              className="input"
              type="number"
              min={1}
              max={43200}
              value={preset.time.countdownMinutes}
              onChange={(e) => setCountdown(Number(e.target.value) || 1)}
            />
            <div className="chip-row">
              {[15, 30, 60, 120, 240].map((minutes) => (
                <button key={minutes} className="chip" onClick={() => setCountdown(minutes)}>
                  {minutes} мин
                </button>
              ))}
            </div>
          </>
        )}

        {preset.time.mode === "since" && (
          <div className="hint" style={{ marginTop: 8 }}>
            Счётчик идёт с момента включения RPC.{" "}
            <a onClick={() => { onResetSession(); patch({ time: { ...preset.time, mode: "since" } }); }}>
              Начать заново
            </a>
          </div>
        )}

        {preset.time.mode === "none" && (
          <div className="hint" style={{ marginTop: 8 }}>
            Таймер скрыт — друзья увидят только текст и картинки.
          </div>
        )}
      </Card>

      <Card icon="image" title="Изображения" hint="assets или ссылка">
        <div className="label">
          <span>Большое изображение</span>
          <span className="counter">Large Image</span>
        </div>
        <div className="asset-row">
          <div className="asset-preview">
            {imagePreview(preset.large.image) ? (
              <img
                src={imagePreview(preset.large.image)}
                alt=""
                onError={(e) => {
                  (e.currentTarget as HTMLImageElement).style.display = "none";
                }}
              />
            ) : (
              <Icon name="image" size={17} />
            )}
          </div>
          <div style={{ flex: 1, minWidth: 0 }}>
            <input
              className="input"
              placeholder="asset_key или https://..."
              value={preset.large.image}
              onChange={(e) => patch({ large: { ...preset.large, image: e.target.value } })}
            />
            <div style={{ display: "flex", gap: 6, marginTop: 6 }}>
              <button className="btn" style={{ height: 26, fontSize: 10.5 }} onClick={() => onOpenAssets("large")}>
                <Icon name="download" size={12} /> Из ассетов
              </button>
              {preset.large.image && (
                <button
                  className="btn"
                  style={{ height: 26, fontSize: 10.5 }}
                  onClick={() => patch({ large: { ...preset.large, image: "" } })}
                >
                  очистить
                </button>
              )}
            </div>
          </div>
        </div>

        <div className="label">
          <span>Текст при наведении</span>
          <span className="counter">{preset.large.text.length}/128</span>
        </div>
        <input
          className="input"
          placeholder="Мой вайб"
          maxLength={128}
          value={preset.large.text}
          onChange={(e) => patch({ large: { ...preset.large, text: e.target.value } })}
        />

        <div className="divider" />

        <div className="label">
          <span>Маленькое изображение</span>
          <span className="counter">Small Image</span>
        </div>
        <div className="asset-row">
          <div className="asset-preview">
            {imagePreview(preset.small.image) ? (
              <img
                src={imagePreview(preset.small.image)}
                alt=""
                onError={(e) => {
                  (e.currentTarget as HTMLImageElement).style.display = "none";
                }}
              />
            ) : (
              <Icon name="image" size={17} />
            )}
          </div>
          <div style={{ flex: 1, minWidth: 0 }}>
            <input
              className="input"
              placeholder="asset_key или https://..."
              value={preset.small.image}
              onChange={(e) => patch({ small: { ...preset.small, image: e.target.value } })}
            />
            <div style={{ display: "flex", gap: 6, marginTop: 6 }}>
              <button className="btn" style={{ height: 26, fontSize: 10.5 }} onClick={() => onOpenAssets("small")}>
                <Icon name="download" size={12} /> Из ассетов
              </button>
              {preset.small.image && (
                <button
                  className="btn"
                  style={{ height: 26, fontSize: 10.5 }}
                  onClick={() => patch({ small: { ...preset.small, image: "" } })}
                >
                  очистить
                </button>
              )}
            </div>
          </div>
        </div>

        <div className="label">
          <span>Текст бейджа</span>
          <span className="counter">{preset.small.text.length}/128</span>
        </div>
        <input
          className="input"
          placeholder="онлайн"
          maxLength={128}
          value={preset.small.text}
          onChange={(e) => patch({ small: { ...preset.small, text: e.target.value } })}
        />
      </Card>

      <Card icon="users" title="Компания" hint="Party Size">
        <Toggle
          on={preset.party.enabled}
          onChange={(next) => patch({ party: { ...preset.party, enabled: next } })}
          label="Показывать размер группы"
          sub="например, «1 из 5»"
        />
        {preset.party.enabled && (
          <div className="row" style={{ marginTop: 10 }}>
            <div>
              <input
                className="input"
                type="number"
                min={1}
                max={999}
                value={preset.party.current}
                onChange={(e) =>
                  patch({ party: { ...preset.party, current: Math.max(1, Number(e.target.value) || 1) } })
                }
              />
              <div className="hint" style={{ marginTop: 3 }}>сейчас</div>
            </div>
            <div>
              <input
                className="input"
                type="number"
                min={1}
                max={999}
                value={preset.party.max}
                onChange={(e) =>
                  patch({ party: { ...preset.party, max: Math.max(1, Number(e.target.value) || 1) } })
                }
              />
              <div className="hint" style={{ marginTop: 3 }}>всего</div>
            </div>
          </div>
        )}
      </Card>

      <Card icon="link" title="Кнопки" hint="до 2">
        <Toggle
          on={preset.buttons.enabled}
          onChange={(next) => patch({ buttons: { ...preset.buttons, enabled: next } })}
          label="Показывать кнопки под статусом"
          sub="открываются в браузере у друзей"
        />
        {preset.buttons.enabled && (
          <div style={{ display: "flex", flexDirection: "column", gap: 10, marginTop: 10 }}>
            {[0, 1].map((index) => {
              const item = preset.buttons.items[index] || { label: "", url: "" };
              const invalid = Boolean(item.url) && !isUrl(item.url);
              return (
                <div key={index}>
                  <div className="label">
                    <span>Кнопка {index + 1}</span>
                  </div>
                  <div className="row">
                    <input
                      className="input"
                      placeholder={index === 0 ? "Мой профиль" : "Discord"}
                      maxLength={32}
                      value={item.label}
                      onChange={(e) => updateButton(index, "label", e.target.value)}
                    />
                    <input
                      className={`input ${invalid ? "error" : ""}`}
                      placeholder="https://..."
                      value={item.url}
                      onChange={(e) => updateButton(index, "url", e.target.value)}
                    />
                  </div>
                  {invalid && <div className="hint" style={{ color: "#ff8d8f" }}>Ссылка должна начинаться с http:// или https://</div>}
                </div>
              );
            })}
          </div>
        )}
      </Card>

      <div className="hint" style={{ textAlign: "center", paddingBottom: 4 }}>
        Тип «{typeLabels[preset.type]}» · {preset.useVariables ? "переменные включены" : "статичный текст"}
      </div>
    </div>
  );
}
