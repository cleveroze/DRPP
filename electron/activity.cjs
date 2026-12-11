"use strict";

const now = () => Math.floor(Date.now() / 1000);

function expand(text, vars, enabled) {
  let out = String(text || "");
  if (!enabled) return out;
  const map = {
    "{time}": vars.time,
    "{cpu}": vars.cpu,
    "{ram}": vars.ram,
    "{active_window}": vars.active_window,
    "{user}": vars.user || "",
  };
  for (const [token, value] of Object.entries(map)) {
    out = out.split(token).join(String(value ?? ""));
  }
  return out.slice(0, 128);
}

function isUrl(value) {
  return /^https?:\/\/[^\s]+$/i.test(String(value || "").trim());
}

function buildActivity(config, context) {
  const vars = context.vars || {};
  const nowTs = now();
  const activity = {
    type: [0, 2, 3, 5].includes(Number(config.type)) ? Number(config.type) : 0,
    instance: false,
  };

  const name = String(config.activityName || "").trim();
  if (name) activity.name = name.slice(0, 128);

  const details = expand(config.details, vars, config.useVariables);
  const state = expand(config.state, vars, config.useVariables);
  if (details) activity.details = details;
  if (state) activity.state = state;

  // timestamps
  const mode = config.time?.mode || "since";
  if (mode === "since") {
    activity.timestamps = { start: context.sessionStart || nowTs };
  } else if (mode === "elapsed") {
    const minutes = Math.max(0, Number(config.time?.elapsedMinutes) || 0);
    const anchor = Number(config.time?.anchorStart) || nowTs - minutes * 60;
    activity.timestamps = { start: anchor };
  } else if (mode === "countdown") {
    const minutes = Math.max(1, Number(config.time?.countdownMinutes) || 1);
    const anchor = Number(config.time?.anchorEnd) || nowTs + minutes * 60;
    activity.timestamps = { end: anchor };
  }

  // party
  if (config.party?.enabled) {
    const current = Math.max(1, Number(config.party.current) || 1);
    const max = Math.max(current, Number(config.party.max) || current);
    activity.party = { id: "drpp", size: [current, max] };
  }

  // assets
  const assets = {};
  const largeImage = String(config.large?.image || "").trim();
  const smallImage = String(config.small?.image || "").trim();
  if (largeImage) {
    assets.large_image = largeImage;
    if (config.large?.text) assets.large_text = String(config.large.text).slice(0, 128);
  }
  if (smallImage) {
    assets.small_image = smallImage;
    if (config.small?.text) assets.small_text = String(config.small.text).slice(0, 128);
  }
  if (Object.keys(assets).length) activity.assets = assets;

  // buttons
  if (config.buttons?.enabled) {
    const buttons = (config.buttons.items || [])
      .map((b) => ({
        label: String(b?.label || "").trim().slice(0, 32),
        url: String(b?.url || "").trim(),
      }))
      .filter((b) => b.label && isUrl(b.url))
      .slice(0, 2);
    if (buttons.length) activity.buttons = buttons;
  }

  return activity;
}

module.exports = { buildActivity, expand, isUrl };
