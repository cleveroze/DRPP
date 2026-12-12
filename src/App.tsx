import { useCallback, useEffect, useRef, useState } from "react";
import { AnimatePresence, MotionConfig, motion } from "framer-motion";
import type { AppState, Preset, RpcStatus, Vars } from "./lib/types";
import { blankPreset, normalizePreset } from "./lib/presets";
import { applyAccent } from "./lib/accents";
import { TitleBar } from "./components/TitleBar";
import { Sidebar } from "./components/Sidebar";
import { PresenceForm } from "./components/PresenceForm";
import { Preview } from "./components/Preview";
import { ToastHost, type ToastItem } from "./components/Toasts";
import { HelpModal } from "./components/HelpModal";
import { AssetsModal } from "./components/AssetsModal";
import { Settings } from "./components/Settings";

const emptyVars: Vars = { time: "--:--", cpu: "0%", ram: "0%", active_window: "—" };

export default function App() {
  const [state, setState] = useState<AppState | null>(null);
  const [version, setVersion] = useState("1.0.0");
  const [sessionStart, setSessionStart] = useState(() => Math.floor(Date.now() / 1000));
  const [status, setStatus] = useState<RpcStatus>({ state: "off" });
  const [vars, setVars] = useState<Vars>(emptyVars);
  const [lookup, setLookup] = useState<{ loading: boolean; name?: string; error?: string }>({ loading: false });
  const [appNames, setAppNames] = useState<Record<string, string>>({});
  const [assetUrls, setAssetUrls] = useState<Record<string, string>>({});
  const [assetsTarget, setAssetsTarget] = useState<"large" | "small" | null>(null);
  const [helpOpen, setHelpOpen] = useState(false);
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const [ready, setReady] = useState(false);
  const [view, setView] = useState<"presence" | "settings">("presence");
  const statusRef = useRef<RpcStatus["state"]>("off");

  const toast = useCallback((text: string, kind: ToastItem["kind"] = "info") => {
    const id = Date.now() + Math.random();
    setToasts((list) => [...list.slice(-3), { id, text, kind }]);
    setTimeout(() => setToasts((list) => list.filter((item) => item.id !== id)), 3600);
  }, []);

  useEffect(() => {
    let alive = true;
    window.drpp.bootstrap().then((data) => {
      if (!alive) return;
      setState(data.state);
      setVersion(data.version);
      setSessionStart(data.sessionStart);
      setStatus(data.status);
      statusRef.current = data.status.state;
      document.body.dataset.theme = data.state.settings.theme;
      setReady(true);
    });

    const offStatus = window.drpp.onStatus((next) => {
      setStatus(next);
      const previous = statusRef.current;
      statusRef.current = next.state;
      if (next.state === "connected" && previous !== "connected") {
        toast("Discord подключён — статус обновляется", "success");
      }
      if (next.state === "error" && previous !== "error" && next.message) {
        toast(next.message, "error");
      }
    });

    const offState = window.drpp.onExternalState((next) => {
      setState(next);
      document.body.dataset.theme = next.settings.theme;
    });

    return () => {
      alive = false;
      offStatus();
      offState();
    };
  }, [toast]);

  useEffect(() => {
    if (!state) return;
    const settings = state.settings;
    document.body.dataset.theme = settings.theme;
    document.body.dataset.style = settings.style;
    document.body.dataset.density = settings.density;
    document.body.dataset.motion = settings.reduceMotion ? "off" : "on";
    applyAccent(settings.accent);
  }, [state?.settings]);

  useEffect(() => {
    if (!state || !ready) return;
    const timer = setTimeout(() => {
      window.drpp.saveState(state);
    }, 350);
    return () => clearTimeout(timer);
  }, [state, ready]);

  useEffect(() => {
    let alive = true;
    const tick = async () => {
      const data = await window.drpp.sampleVars();
      if (!alive) return;
      setVars(data.vars);
      setSessionStart(data.sessionStart);
    };
    tick();
    const timer = setInterval(tick, 5000);
    return () => {
      alive = false;
      clearInterval(timer);
    };
  }, []);

  const preset = state?.presets.find((item) => item.id === state.activeId) || state?.presets[0];

  const setPreset = (next: Preset) => {
    if (!state) return;
    setState({
      ...state,
      presets: state.presets.map((item) => (item.id === next.id ? next : item)),
      activeId: next.id,
    });
  };

  const selectPreset = (id: string) => {
    if (!state) return;
    setState({ ...state, activeId: id });
    setLookup({ loading: false, name: appNames[state.presets.find((p) => p.id === id)?.appId || ""] });
  };

  const addPreset = () => {
    if (!state) return;
    const preset = blankPreset(`Статус ${state.presets.length + 1}`);
    preset.appId = state.presets.find((p) => p.appId)?.appId || "";
    setState({ ...state, presets: [...state.presets, preset], activeId: preset.id });
    toast("Профиль создан");
  };

  const duplicatePreset = (id: string) => {
    if (!state) return;
    const source = state.presets.find((item) => item.id === id);
    if (!source) return;
    const copy: Preset = {
      ...JSON.parse(JSON.stringify(source)),
      id: Math.random().toString(16).slice(2, 10) + Date.now().toString(16).slice(-4),
      name: `${source.name} копия`,
    };
    setState({ ...state, presets: [...state.presets, copy], activeId: copy.id });
    toast("Профиль продублирован");
  };

  const deletePreset = (id: string) => {
    if (!state || state.presets.length <= 1) return;
    const presets = state.presets.filter((item) => item.id !== id);
    setState({ ...state, presets, activeId: state.activeId === id ? presets[0].id : state.activeId });
    toast("Профиль удалён");
  };

  const renamePreset = (id: string, name: string) => {
    if (!state) return;
    setState({
      ...state,
      presets: state.presets.map((item) => (item.id === id ? { ...item, name } : item)),
    });
  };

  const changeSetting = (patch: Partial<AppState["settings"]>) => {
    if (!state) return;
    const next = { ...state.settings, ...patch };
    setState({ ...state, settings: next });
    if (patch.theme !== undefined) window.drpp.setTheme(patch.theme);
    if (patch.autostart !== undefined) {
      window.drpp.setAutostart(patch.autostart).then((actual) => {
        toast(actual ? "Автозапуск включён" : "Автозапуск выключен", "info");
      });
    }
  };

  const toggleEnabled = (next: boolean) => {
    if (!state) return;
    setState({ ...state, settings: { ...state.settings, rpcEnabled: next } });
    window.drpp.setEnabled(next);
    toast(next ? "Rich Presence включён" : "Rich Presence выключен", next ? "success" : "info");
  };

  const lookupApp = async () => {
    if (!preset) return;
    setLookup({ loading: true });
    const result = await window.drpp.lookupApp(preset.appId);
    if (result.ok) {
      setLookup({ loading: false, name: result.name });
      setAppNames((map) => ({ ...map, [preset.appId]: result.name || "" }));
    } else {
      setLookup({ loading: false, error: result.error });
    }
  };

  const exportProfiles = async () => {
    if (!state) return;
    const payload = {
      app: "DRPP",
      version,
      exportedAt: new Date().toISOString(),
      presets: state.presets,
    };
    const result = await window.drpp.exportJSON({
      name: "drpp-presets.json",
      json: JSON.stringify(payload, null, 2),
    });
    if (result.ok) toast("Профили сохранены в JSON", "success");
    else if (result.error) toast(result.error, "error");
  };

  const importProfiles = async () => {
    if (!state) return;
    const result = await window.drpp.importJSON();
    if (!result.ok || !result.json) {
      if (result.error) toast(result.error, "error");
      return;
    }
    try {
      const parsed = JSON.parse(result.json);
      const incoming: Preset[] = Array.isArray(parsed)
        ? parsed
        : Array.isArray(parsed.presets)
          ? parsed.presets
          : [parsed];
      const presets = incoming
        .filter((item) => item && typeof item === "object")
        .slice(0, 40)
        .map((item) => normalizePreset({ ...item, id: undefined }));
      if (!presets.length) {
        toast("В файле нет профилей", "error");
        return;
      }
      setState({ ...state, presets: [...state.presets, ...presets], activeId: presets[0].id });
      toast(`Импортировано профилей: ${presets.length}`, "success");
    } catch {
      toast("Не удалось прочитать JSON", "error");
    }
  };

  const resetSession = async () => {
    const started = await window.drpp.resetSession();
    setSessionStart(started);
  };

  if (!state || !preset) {
    return (
      <div className="app">
        <div style={{ flex: 1, display: "grid", placeItems: "center" }}>
          <motion.div
            initial={{ opacity: 0, scale: 0.92 }}
            animate={{ opacity: 1, scale: 1 }}
            style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 12 }}
          >
            <img src="./logo-256.png" alt="DRPP" style={{ width: 86, height: 86 }} />
            <div style={{ fontSize: 18, fontWeight: 700, letterSpacing: "0.04em" }}>DRPP</div>
            <div style={{ fontSize: 11, color: "var(--muted)" }}>Discord Presence Pro</div>
          </motion.div>
        </div>
      </div>
    );
  }

  return (
    <MotionConfig reducedMotion={state.settings.reduceMotion ? "always" : "never"}>
      <div className="app">
      <TitleBar
        status={status}
        onMinimize={() => window.drpp.minimize()}
        onClose={() => window.drpp.close()}
        onSettings={() => setView(view === "settings" ? "presence" : "settings")}
      />

      <div className="shell">
        <Sidebar
          state={state}
          onSelect={selectPreset}
          onAdd={addPreset}
          onDuplicate={duplicatePreset}
          onDelete={deletePreset}
          onRename={renamePreset}
          onImport={importProfiles}
          onExport={exportProfiles}
          version={version}
        />

        <main className="content scroll-thin">
          {view === "settings" ? (
            <Settings
              settings={state.settings}
              onPatch={changeSetting}
              onClose={() => setView("presence")}
              version={version}
            />
          ) : (
            <div className="content-grid">
            <div>
              <h2 className="section-title">{preset.name}</h2>
              <p className="section-sub">
                {preset.appId ? `Приложение ${appNames[preset.appId] || preset.appId}` : "Укажи Application ID, чтобы включить статус"}
              </p>
              <PresenceForm
                preset={preset}
                setPreset={setPreset}
                enabled={state.settings.rpcEnabled}
                onToggleEnabled={toggleEnabled}
                lookup={lookup}
                onLookup={lookupApp}
                onOpenHelp={() => setHelpOpen(true)}
                onOpenAssets={(target) => setAssetsTarget(target)}
                onResetSession={resetSession}
                assetUrls={assetUrls}
                vars={vars}
              />
            </div>

            <div className="preview-col">
              <Preview
                preset={preset}
                sessionStart={sessionStart}
                appName={appNames[preset.appId] || ""}
                vars={vars}
                assetMap={assetUrls}
                enabled={state.settings.rpcEnabled}
              />
            </div>
          </div>
          )}
        </main>
      </div>

      <AnimatePresence>
        {helpOpen && <HelpModal onClose={() => setHelpOpen(false)} />}
        {assetsTarget && (
          <AssetsModal
            target={assetsTarget}
            appId={preset.appId}
            token={state.settings.botToken}
            onToken={(token) => changeSetting({ botToken: token })}
            onError={(message) => toast(message, "error")}
            onPick={(key, url) => {
              setAssetUrls((map) => ({ ...map, [key]: url }));
              if (assetsTarget === "large") {
                setPreset({ ...preset, large: { ...preset.large, image: key } });
              } else {
                setPreset({ ...preset, small: { ...preset.small, image: key } });
              }
            }}
            onClose={() => setAssetsTarget(null)}
          />
        )}
      </AnimatePresence>

      <ToastHost toasts={toasts} onDismiss={(id) => setToasts((list) => list.filter((item) => item.id !== id))} />
      </div>
    </MotionConfig>
  );
}
