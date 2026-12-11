import { useState } from "react";
import { Modal } from "./Modal";
import { Icon } from "./Icons";

export function HelpModal({ onClose }: { onClose: () => void }) {
  const [copied, setCopied] = useState(false);

  const openPortal = () => window.drpp.openExternal("https://discord.com/developers/applications");

  return (
    <Modal
      title="App ID за 30 секунд"
      subtitle="Rich Presence работает от имени твоего Discord-приложения."
      onClose={onClose}
      width={560}
    >
      <ol>
        <li>
          Открой <a onClick={openPortal} style={{ color: "var(--accent)", cursor: "pointer" }}>Developer Portal</a> и нажми{" "}
          <b>New Application</b>.
        </li>
        <li>
          Введи имя — именно его друзья увидят в статусе («Играет в …»). Создай приложение.
        </li>
        <li>
          На вкладке <b>General Information</b> скопируй <b>Application ID</b> и вставь в DRPP.
        </li>
        <li>
          Для картинок: <b>Rich Presence → Art Assets</b> → загрузи изображения и запомни их имена.
          Эти имена и есть asset key.
        </li>
        <li>
          Хочешь, чтобы DRPP сам подгружал список ассетов? <b>Bot → Reset Token</b>, скопируй токен и
          вставь его в окно «Ассеты». Токен хранится только на твоём компьютере.
        </li>
      </ol>
      <p>
        Внешние ссылки (<code>https://…</code>) можно вставлять вместо asset key — Discord подтянет
        картинку сам.
      </p>
      <div style={{ display: "flex", gap: 8, marginTop: 14 }}>
        <button className="btn btn-primary" onClick={openPortal}>
          <Icon name="external" size={13} /> Открыть Developer Portal
        </button>
        <button
          className="btn"
          onClick={async () => {
            await navigator.clipboard.writeText("https://discord.com/developers/applications");
            setCopied(true);
            setTimeout(() => setCopied(false), 1600);
          }}
        >
          <Icon name={copied ? "check" : "copy"} size={13} /> {copied ? "Скопировано" : "Копировать ссылку"}
        </button>
      </div>
    </Modal>
  );
}
