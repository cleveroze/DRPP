import { motion } from "framer-motion";
import type { RpcStatus } from "../lib/types";
import { Icon } from "./Icons";

const statusText: Record<RpcStatus["state"], string> = {
  off: "RPC выключен",
  connecting: "Подключение к Discord…",
  connected: "RPC подключён",
  waiting: "Ждём Discord",
  error: "Ошибка подключения",
};

export function TitleBar({
  status,
  onMinimize,
  onClose,
  onSettings,
}: {
  status: RpcStatus;
  onMinimize: () => void;
  onClose: () => void;
  onSettings: () => void;
}) {
  const label = status.state === "error" && status.message ? status.message : statusText[status.state];

  return (
    <header className="titlebar">
      <div className="brand">
        <img src="./logo-256.png" alt="DRPP" draggable={false} />
        <div>
          <div className="brand-name">DRPP</div>
          <div className="brand-sub">Discord Presence Pro</div>
        </div>
      </div>

      <motion.div
        className="status-pill"
        key={status.state}
        initial={{ opacity: 0, y: -4 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.25 }}
        title={label}
      >
        <span className={`status-dot ${status.state}`} />
        <span style={{ maxWidth: 220, overflow: "hidden", textOverflow: "ellipsis" }}>{label}</span>
      </motion.div>

      <div style={{ flex: 1 }} />

      <button className="win-btn no-drag" onClick={onSettings} title="Настройки">
        <Icon name="settings" size={16} />
      </button>
      <button className="win-btn no-drag" onClick={onMinimize} title="Свернуть в трей">
        <Icon name="minus" size={15} />
      </button>
      <button className="win-btn close no-drag" onClick={onClose} title="Закрыть в трей">
        <Icon name="x" size={15} />
      </button>
    </header>
  );
}
