import { useEffect, useState } from "react";
import { Modal } from "./Modal";
import { Icon } from "./Icons";
import type { AssetItem } from "../lib/types";

export function AssetsModal({
  target,
  appId,
  token,
  onToken,
  onPick,
  onClose,
  onError,
}: {
  target: "large" | "small";
  appId: string;
  token: string;
  onToken: (token: string) => void;
  onPick: (key: string, url: string) => void;
  onClose: () => void;
  onError: (message: string) => void;
}) {
  const [assets, setAssets] = useState<AssetItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [draftToken, setDraftToken] = useState(token);
  const [showToken, setShowToken] = useState(!token);

  const load = async (rawToken: string) => {
    if (!rawToken.trim()) {
      setShowToken(true);
      setError("Вставь Bot Token, чтобы подтянуть ассеты");
      return;
    }
    setLoading(true);
    setError("");
    const result = await window.drpp.listAssets(appId, rawToken.trim());
    setLoading(false);
    if (!result.ok) {
      setError(result.error || "Не удалось загрузить ассеты");
      setAssets([]);
      return;
    }
    onToken(rawToken.trim());
    setShowToken(false);
    setAssets(result.assets || []);
    if (!result.assets?.length) {
      if (result.ownerId && appId && result.ownerId !== appId) {
        setError(
          `Токен принадлежит приложению ${result.ownerId}, а в DRPP указан ${appId}. Скопируй токен того же приложения.`
        );
      } else {
        setError(
          "Discord вернул пустой список. Проверь, что ассеты сохранены (Save Changes) и что это то же приложение, что Application ID в DRPP."
        );
      }
    }
  };

  useEffect(() => {
    if (token && appId) load(token);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <Modal
      title={target === "large" ? "Большое изображение" : "Маленькое изображение"}
      subtitle="Ассеты из Rich Presence → Art Assets твоего приложения."
      onClose={onClose}
      width={620}
    >
      <div style={{ display: "flex", gap: 8 }}>
        <input
          className="input"
          type={showToken ? "text" : "password"}
          placeholder="Bot Token (нужен только для списка ассетов)"
          value={draftToken}
          onChange={(event) => setDraftToken(event.target.value)}
          style={{ fontFamily: "ui-monospace, Consolas, monospace" }}
        />
        <button className="btn" onClick={() => setShowToken(!showToken)} title="Показать/скрыть">
          <Icon name="eye" size={13} />
        </button>
        <button className="btn btn-primary" onClick={() => load(draftToken)} disabled={loading}>
          {loading ? <Icon name="refresh" size={13} /> : <Icon name="download" size={13} />}
          Загрузить
        </button>
      </div>

      {error && <div className="hint" style={{ color: "#ff8d8f", marginTop: 8 }}>{error}</div>}

      {assets.length > 0 && (
        <div
          style={{
            marginTop: 14,
            display: "grid",
            gridTemplateColumns: "repeat(auto-fill, minmax(96px, 1fr))",
            gap: 8,
            maxHeight: 300,
            overflowY: "auto",
          }}
          className="scroll-thin"
        >
          {assets.map((asset) => (
            <button
              key={asset.name}
              className="btn"
              style={{
                height: "auto",
                padding: 6,
                flexDirection: "column",
                gap: 6,
                background: "var(--card)",
              }}
              onClick={() => {
                onPick(asset.name, asset.url);
                onClose();
              }}
            >
              {asset.url ? (
                <img
                  src={asset.url}
                  alt={asset.name}
                  style={{ width: "100%", height: 56, objectFit: "cover", borderRadius: 8 }}
                />
              ) : (
                <span className="card-icon" style={{ width: 40, height: 40 }}>
                  <Icon name="image" size={16} />
                </span>
              )}
              <span
                style={{
                  fontSize: 10,
                  maxWidth: "100%",
                  overflow: "hidden",
                  textOverflow: "ellipsis",
                  whiteSpace: "nowrap",
                }}
              >
                {asset.name}
              </span>
            </button>
          ))}
        </div>
      )}

      <div className="hint">
        Нет токена под рукой? Просто закрой окно и впиши имя ассета (ключ) вручную — DRPP отправит его
        в Discord как есть.
      </div>
      <div style={{ marginTop: 12, display: "flex", justifyContent: "flex-end" }}>
        <button className="btn" onClick={onClose}>
          Закрыть
        </button>
      </div>
    </Modal>
  );
}
