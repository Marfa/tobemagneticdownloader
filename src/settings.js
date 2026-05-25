const fs = require('fs');
const path = require('path');
const { app } = require('electron');

const DEFAULT_PROXY = {
  enabled: false,
  host: '',
  port: 0,
};

function getSettingsPath() {
  return path.join(app.getPath('userData'), 'settings.json');
}

function readSettings() {
  try {
    const raw = fs.readFileSync(getSettingsPath(), 'utf8');
    const data = JSON.parse(raw);
    return { settings: normalizeSettings(data), fileExists: true };
  } catch {
    return { settings: defaultSettings(), fileExists: false };
  }
}

function defaultSettings() {
  return {
    locale: 'ru',
    proxy: { ...DEFAULT_PROXY },
    rememberLogin: false,
    credentials: null,
    courseUrl: null,
    lessonInput: null,
    lastDownloadDir: null,
  };
}

function normalizeProxySettings(data, base) {
  const saved = data?.proxy;
  if (!saved) return { ...base.proxy };

  const host = String(saved.host ?? '').trim();
  const port = Number(saved.port) || 0;
  const enabled = Boolean(saved.enabled);

  if (!enabled && !host && !port) {
    return { ...base.proxy };
  }

  return {
    enabled,
    host: host || base.proxy.host,
    port: port || base.proxy.port,
  };
}

function normalizeSettings(data) {
  const base = defaultSettings();
  const locale = data?.locale === 'en' ? 'en' : 'ru';
  return {
    locale,
    proxy: normalizeProxySettings(data, base),
    rememberLogin: Boolean(data?.rememberLogin),
    credentials:
      data?.rememberLogin && data?.credentials?.username
        ? {
            username: String(data.credentials.username),
            password: String(data.credentials.password ?? ''),
          }
        : null,
    courseUrl: data?.courseUrl
      ? String(data.courseUrl)
      : data?.lessonInput
        ? String(data.lessonInput)
        : null,
    lessonInput: data?.lessonInput
      ? String(data.lessonInput)
      : data?.courseUrl
        ? String(data.courseUrl)
        : null,
    lastDownloadDir: data?.lastDownloadDir ? String(data.lastDownloadDir) : null,
  };
}

function writeSettings(settings) {
  const dir = path.dirname(getSettingsPath());
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(getSettingsPath(), JSON.stringify(settings, null, 2), 'utf8');
}

function saveSettings(partial) {
  const { settings: current } = readSettings();
  const next = { ...current, ...partial };

  if (partial.proxy) {
    next.proxy = { ...current.proxy, ...partial.proxy };
  }

  if (Object.prototype.hasOwnProperty.call(partial, 'rememberLogin')) {
    next.rememberLogin = Boolean(partial.rememberLogin);
    if (!next.rememberLogin) {
      next.credentials = null;
    }
  }

  if (partial.credentials !== undefined) {
    next.credentials = partial.credentials;
  }

  if (Object.prototype.hasOwnProperty.call(partial, 'courseUrl')) {
    next.courseUrl = partial.courseUrl;
    next.lessonInput = partial.courseUrl;
  }

  if (Object.prototype.hasOwnProperty.call(partial, 'lessonInput')) {
    next.lessonInput = partial.lessonInput;
  }

  if (Object.prototype.hasOwnProperty.call(partial, 'lastDownloadDir')) {
    next.lastDownloadDir = partial.lastDownloadDir;
  }

  if (Object.prototype.hasOwnProperty.call(partial, 'locale')) {
    next.locale = partial.locale === 'en' ? 'en' : 'ru';
  }

  writeSettings(next);
  return next;
}

function clearAuthCredentials() {
  const { settings: current } = readSettings();
  current.rememberLogin = false;
  current.credentials = null;
  current.courseUrl = null;
  current.lessonInput = null;
  writeSettings(current);
  return current;
}

module.exports = {
  readSettings,
  saveSettings,
  clearAuthCredentials,
  DEFAULT_PROXY,
};
