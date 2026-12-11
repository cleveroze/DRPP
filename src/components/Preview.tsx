import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import type { Preset, Vars } from "../lib/types";
import { expandPreview, formatClock, isUrl, typeLabels } from "../lib/presets";
import { Icon } from "./Icons";

function artSrc(image: string, assetMap: Record<string, string>) {
  if (!image) return "./logo-256.png";
  if (/^https?:\/\//i.test(image)) return image;
  return assetMap[image] || "./logo-256.png";
}

export function Preview({
  preset,
  sessionStart,
  appName,
  vars,
  assetMap,
  enabled,
}: {
  preset: Preset;
  sessionStart: number;
  appName: string;
  vars: Vars;
  assetMap: Record<string, string>;
  enabled: boolean;
}) {
  const [now, setNow] = useState(Date.now() / 1000);

  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now() / 1000), 1000);
    return () => clearInterval(timer);
  }, []);

  const details = expandPreview(
    preset.useVariables ? preset.details : preset.details,
    vars as unknown as Record<string, string>,
    preset.useVariables
  );
  const state = expandPreview(preset.state, vars as unknown as Record<string, string>, preset.useVariables);

  let timer: string | null = null;
  if (preset.time.mode === "since") {
    timer = formatClock(now - sessionStart);
  } else if (preset.time.mode === "elapsed") {
    const anchor = preset.time.anchorStart || now - preset.time.elapsedMinutes * 60;
    timer = formatClock(now - anchor);
  } else if (preset.time.mode === "countdown") {
    const anchor = preset.time.anchorEnd || now;
    timer = formatClock(anchor - now);
  }

  const bigImage = artSrc(preset.large.image, assetMap);
  const smallImage = artSrc(preset.small.image, assetMap);
  const buttons = preset.buttons.enabled
    ? preset.buttons.items.filter((b) => b.label.trim() && isUrl(b.url)).slice(0, 2)
    : [];

  const title = (preset.activityName || appName || "DRPP").trim();

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
      <div style={{ display: "flex", alignItems: "center", gap: 8, padding: "0 4px" }}>
        <Icon name="eye" size={14} className="muted" />
        <span style={{ fontSize: 11.5, fontWeight: 650, letterSpacing: "0.02em" }}>Live Preview</span>
        <span style={{ marginLeft: "auto", fontSize: 10, color: "var(--muted)" }}>
          {enabled ? "как видят друзья" : "RPC выключен"}
        </span>
      </div>

      <motion.div
        className="dc-card"
        layout
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ type: "spring", stiffness: 240, damping: 28 }}
      >
        <div className="dc-head">
          <div className="dc-avatar">
            <img src="./logo-256.png" alt="" />
          </div>
          <div>
            <div className="dc-user">DRPP</div>
            <div className="dc-tag">Discord Presence Pro</div>
          </div>
        </div>

        <div className="dc-activity-tag">
          <Icon name={preset.type === 2 ? "music" : preset.type === 3 ? "eye" : preset.type === 5 ? "trophy" : "gamepad"} size={11} />
          {typeLabels[preset.type] || "Играет в"} {title}
        </div>

        <div className="dc-body">
          <div className="dc-art" style={{ background: preset.large.image ? "#1e1f22" : "transparent" }}>
            <motion.img
              key={bigImage}
              src={bigImage}
              alt=""
              initial={{ opacity: 0, scale: 1.04 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.3 }}
              onError={(e) => {
                (e.currentTarget as HTMLImageElement).src = "./logo-256.png";
              }}
              style={{ objectFit: preset.large.image ? "cover" : "contain" }}
            />
            {preset.small.image && (
              <div className="dc-badge">
                <img
                  src={smallImage}
                  alt=""
                  onError={(e) => {
                    (e.currentTarget as HTMLImageElement).src = "./logo-256.png";
                  }}
                />
              </div>
            )}
          </div>

          <div className="dc-info">
            {details && <div className="dc-line">{details}</div>}
            {state && <div className="dc-line dim">{state}</div>}

            {preset.party.enabled && (
              <div className="dc-party">
                <Icon name="users" size={11} />
                {preset.party.current} из {preset.party.max}
              </div>
            )}

            {timer && (
              <div className="dc-time">
                <Icon name="clock" size={11} />
                {preset.time.mode === "countdown" ? `${timer} осталось` : timer}
              </div>
            )}
          </div>
        </div>

        {buttons.length > 0 && (
          <div className="dc-buttons">
            {buttons.map((button, index) => (
              <button key={index} className="dc-button" title={button.url}>
                {button.label}
              </button>
            ))}
          </div>
        )}
      </motion.div>

      <div className="preview-note">
        Discord показывает имя приложения из Developer Portal.
        <br />
        Кнопки открываются у друзей по нажатию.
      </div>
    </div>
  );
}
