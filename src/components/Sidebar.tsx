import { useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import type { AppState, Preset } from "../lib/types";
import { Icon } from "./Icons";

function initials(preset: Preset) {
  const source = preset.name.trim() || "DRPP";
  return source.slice(0, 1).toUpperCase();
}

export function Sidebar({
  state,
  onSelect,
  onAdd,
  onDuplicate,
  onDelete,
  onRename,
  onImport,
  onExport,
  onSetting,
  version,
}: {
  state: AppState;
  onSelect: (id: string) => void;
  onAdd: () => void;
  onDuplicate: (id: string) => void;
  onDelete: (id: string) => void;
  onRename: (id: string, name: string) => void;
  onImport: () => void;
  onExport: () => void;
  onSetting: (patch: Partial<AppState["settings"]>) => void;
  version: string;
}) {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draft, setDraft] = useState("");
  const [confirmId, setConfirmId] = useState<string | null>(null);

  const commit = () => {
    if (editingId && draft.trim()) onRename(editingId, draft.trim().slice(0, 40));
    setEditingId(null);
  };

  return (
    <aside className="sidebar">
      <div className="side-title">
        <span>Профили</span>
        <button className="icon-btn" onClick={onAdd} title="Новый профиль">
          <Icon name="plus" size={14} />
        </button>
      </div>

      <div className="preset-list">
        {state.presets.map((preset) => {
          const active = preset.id === state.activeId;
          return (
            <motion.div
              key={preset.id}
              layout
              className={`preset ${active ? "active" : ""}`}
              onClick={() => {
                if (editingId !== preset.id && confirmId !== preset.id) onSelect(preset.id);
              }}
              whileTap={{ scale: 0.985 }}
            >
              <div className="preset-avatar">{initials(preset)}</div>
              <div className="preset-meta">
                {editingId === preset.id ? (
                  <input
                    className="input"
                    style={{ height: 24, padding: "2px 8px", fontSize: 12 }}
                    value={draft}
                    autoFocus
                    onChange={(e) => setDraft(e.target.value)}
                    onBlur={commit}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") commit();
                      if (e.key === "Escape") setEditingId(null);
                    }}
                    onClick={(e) => e.stopPropagation()}
                  />
                ) : (
                  <>
                    <div className="preset-name">{preset.name}</div>
                    <div className="preset-sub">
                      {preset.appId ? `ID ${preset.appId}` : "без Application ID"}
                    </div>
                  </>
                )}
              </div>

              {confirmId === preset.id ? (
                <div className="preset-actions" style={{ opacity: 1 }}>
                  <button
                    className="mini-btn"
                    title="Удалить"
                    onClick={(e) => {
                      e.stopPropagation();
                      onDelete(preset.id);
                      setConfirmId(null);
                    }}
                  >
                    <Icon name="check" size={13} />
                  </button>
                  <button
                    className="mini-btn"
                    title="Отмена"
                    onClick={(e) => {
                      e.stopPropagation();
                      setConfirmId(null);
                    }}
                  >
                    <Icon name="x" size={13} />
                  </button>
                </div>
              ) : (
                <div className="preset-actions">
                  <button
                    className="mini-btn"
                    title="Переименовать"
                    onClick={(e) => {
                      e.stopPropagation();
                      setEditingId(preset.id);
                      setDraft(preset.name);
                    }}
                  >
                    <Icon name="edit" size={13} />
                  </button>
                  <button
                    className="mini-btn"
                    title="Дублировать"
                    onClick={(e) => {
                      e.stopPropagation();
                      onDuplicate(preset.id);
                    }}
                  >
                    <Icon name="copy" size={13} />
                  </button>
                  <button
                    className="mini-btn"
                    title="Удалить"
                    disabled={state.presets.length <= 1}
                    onClick={(e) => {
                      e.stopPropagation();
                      setConfirmId(preset.id);
                    }}
                  >
                    <Icon name="trash" size={13} />
                  </button>
                </div>
              )}
            </motion.div>
          );
        })}
      </div>

      <div className="sidebar-foot">
        <div className="toggle-row">
          <button
            className={`toggle ${state.settings.autostart ? "on" : ""}`}
            onClick={() => onSetting({ autostart: !state.settings.autostart })}
            aria-label="Автозапуск"
          >
            <span className="toggle-knob" />
          </button>
          <div>
            <div className="t-label">С Windows</div>
            <div className="t-sub">автозапуск в трее</div>
          </div>
        </div>

        <AnimatePresence>{null}</AnimatePresence>

        <div style={{ display: "flex", gap: 6 }}>
          <button className="btn" style={{ flex: 1 }} onClick={onImport} title="Импорт JSON">
            <Icon name="upload" size={13} /> Импорт
          </button>
          <button className="btn" style={{ flex: 1 }} onClick={onExport} title="Экспорт JSON">
            <Icon name="download" size={13} /> Экспорт
          </button>
        </div>

        <div style={{ textAlign: "center", fontSize: 10, color: "var(--muted)", marginTop: 2 }}>
          DRPP v{version} · by cleveroze
        </div>
      </div>
    </aside>
  );
}
