const fs = require('fs');
const path = require('path');
const cheerio = require('cheerio');
const { BrowserWindow } = require('electron');
const {
  createProxyDownloadClient,
  applyElectronProxy,
  isAbortError,
  refreshHttpClientFromBrowser,
} = require('./auth');
const { t, getLocale, formatBytes } = require('./i18n');
const { isLoginPageUrl } = require('./url-utils');

const DOWNLOAD_REQUEST_TIMEOUT_MS = 600000;
const MIN_MP3_BYTES = 10 * 1024;
const PAGE_LOAD_TIMEOUT_MS = 120000;
const SHOW_BROWSER = process.env.TBM_AUTH_VISIBLE === '1';

function delay(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
const USER_AGENT =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';

function resolveUrl(href, baseUrl) {
  try {
    return new URL(href, baseUrl).href;
  } catch {
    return null;
  }
}

/** Kajabi: …/file.mp3 или …/file-mp3 (без точки перед mp3). */
function isCourseAudioUrl(url) {
  if (!url || !String(url).trim()) return false;
  try {
    const { pathname } = new URL(url, 'https://login.tobemagnetic.com');
    const path = pathname.toLowerCase();
    if (path.includes('/courses/downloads/')) return true;
    return /\.mp3$/i.test(path) || /-mp3$/i.test(path);
  } catch {
    const s = String(url).toLowerCase();
    return (
      /\/courses\/downloads\//i.test(s) ||
      /\.mp3(\?|#|$)/i.test(s) ||
      /-mp3(\?|#|$)/i.test(s)
    );
  }
}

function collectMp3FromNodes($, $root, baseUrl, urls) {
  $root.find('audio[src]').each((_, el) => {
    const src = $(el).attr('src');
    if (!src) return;
    const absolute = resolveUrl(src, baseUrl);
    if (absolute) urls.push(absolute);
  });
  $root.find('audio source[src], source[src]').each((_, el) => {
    const src = $(el).attr('src');
    if (!src || !isCourseAudioUrl(src)) return;
    const absolute = resolveUrl(src, baseUrl);
    if (absolute) urls.push(absolute);
  });
}

function extractMp3FromHtml(html, pageUrl) {
  const $ = cheerio.load(html);
  const urls = [];

  const $wrapper = $('[id^="audiojs_wrapper"]').first();
  if ($wrapper.length) {
    collectMp3FromNodes($, $wrapper, pageUrl, urls);
  }

  if (!urls.length) {
    collectMp3FromNodes($, $('body').length ? $('body') : $('html'), pageUrl, urls);
  }

  const patterns = [
    /https?:\/\/[^"'\\s]+(?:\.mp3|-mp3)[^"'\\s]*/gi,
    /\/courses\/downloads\/[^"'\\s]+/gi,
  ];
  for (const pattern of patterns) {
    for (const match of String(html).matchAll(pattern)) {
      const absolute = resolveUrl(match[0], pageUrl);
      if (absolute && isCourseAudioUrl(absolute)) urls.push(absolute);
    }
  }

  return [...new Set(urls)];
}

function filenameFromUrl(url) {
  try {
    const name = path.basename(new URL(url).pathname);
    if (!name) return 'audio.mp3';
    if (/\.mp3$/i.test(name)) return name;
    if (/-mp3$/i.test(name)) return name.replace(/-mp3$/i, '.mp3');
    return `${name}.mp3`;
  } catch {
    /* ignore */
  }
  return 'audio.mp3';
}

const EXTRACT_MP3_JS = `(() => {
  const urls = [];
  const add = (src, requireAudioUrl) => {
    if (!src) return;
    try {
      const href = new URL(src, location.href).href;
      if (requireAudioUrl) {
        const p = new URL(href).pathname.toLowerCase();
        const ok =
          p.includes('/courses/downloads/') || /\\.mp3$/i.test(p) || /-mp3$/i.test(p);
        if (!ok) return;
      }
      urls.push(href);
    } catch {
      /* skip */
    }
  };
  const wrapper = document.querySelector('[id^="audiojs_wrapper"]');
  if (wrapper) {
    wrapper.querySelectorAll('audio[src]').forEach((el) => add(el.getAttribute('src'), false));
    if (urls.length) return [...new Set(urls)];
  }
  document.querySelectorAll('audio[src]').forEach((el) => add(el.getAttribute('src'), false));
  if (urls.length) return [...new Set(urls)];
  document.querySelectorAll('audio source[src], source[src]').forEach((el) =>
    add(el.getAttribute('src'), true)
  );
  return [...new Set(urls)];
})()`;

async function fetchCoursePageInBrowser(browserSession, courseUrl, proxy) {
  const locale = getLocale();
  await applyElectronProxy(browserSession, proxy);

  return new Promise((resolve, reject) => {
    const win = new BrowserWindow({
      show: false,
      skipTaskbar: !SHOW_BROWSER,
      width: 960,
      height: 720,
      autoHideMenuBar: true,
      webPreferences: {
        session: browserSession,
        nodeIntegration: false,
        contextIsolation: true,
        backgroundThrottling: false,
      },
    });

    if (SHOW_BROWSER) {
      win.show();
    }

    let settled = false;

    const cleanup = () => {
      clearTimeout(timer);
      if (!win.isDestroyed()) win.destroy();
    };

    const settle = (fn) => {
      if (settled) return;
      settled = true;
      cleanup();
      fn();
    };

    const timer = setTimeout(() => {
      settle(() =>
        reject(
          new Error(
            t('auth.timeout', locale, {
              detail: t('auth.timeoutDetailCoursePage', locale),
            })
          )
        )
      );
    }, PAGE_LOAD_TIMEOUT_MS);

    async function onLoaded() {
      try {
        const pageUrl = win.webContents.getURL();
        const state = await win.webContents.executeJavaScript(`(() => ({
          url: location.href,
          blocked: /cloudflare|you have been blocked|attention required/i.test(
            (document.title || '') + ' ' + (document.body?.innerText || '')
          ),
        }))()`);

        if (state.blocked) {
          settle(() => reject(new Error(t('audio.pageBlocked', locale))));
          return;
        }

        if (isLoginPageUrl(pageUrl)) {
          settle(() => reject(new Error(t('audio.sessionExpired', locale))));
          return;
        }

        let mp3FromDom = [];
        const waitUntil = Date.now() + 45000;
        while (Date.now() < waitUntil) {
          mp3FromDom = await win.webContents.executeJavaScript(EXTRACT_MP3_JS);
          if (mp3FromDom.length) break;
          await delay(600);
        }

        const html = await win.webContents.executeJavaScript(
          'document.documentElement.outerHTML'
        );
        const mp3Urls = mp3FromDom.length
          ? mp3FromDom
          : extractMp3FromHtml(html, pageUrl);

        settle(() => resolve({ html, pageUrl, mp3Urls }));
      } catch (err) {
        settle(() => reject(err));
      }
    }

    win.webContents.on('did-finish-load', () => {
      onLoaded().catch((err) => settle(() => reject(err)));
    });

    win.webContents.on(
      'did-fail-load',
      (_event, errorCode, errorDescription, _validatedURL, isMainFrame) => {
        if (!isMainFrame || isAbortError(errorCode, errorDescription)) return;
        settle(() =>
          reject(
            new Error(
              t('audio.pageHttpError', locale, {
                status: errorCode,
              })
            )
          )
        );
      }
    );

    win.loadURL(courseUrl).catch((err) => {
      if (isAbortError(null, err?.message)) return;
      settle(() => reject(err));
    });
  });
}

async function fetchCoursePageWithAxios(client, courseUrl) {
  const locale = getLocale();
  const response = await client.get(courseUrl, {
    maxRedirects: 10,
    timeout: 120000,
    validateStatus: () => true,
    responseType: 'text',
    headers: {
      Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
      Referer: 'https://login.tobemagnetic.com/',
      'Accept-Language': 'en-US,en;q=0.9',
    },
  });

  if (response.status >= 400) {
    throw new Error(
      t('audio.pageHttpError', locale, { status: response.status })
    );
  }

  const html = String(response.data ?? '');
  const finalUrl = response.request?.res?.responseUrl || courseUrl;

  if (/cloudflare|you have been blocked/i.test(html)) {
    throw new Error(t('audio.pageBlocked', locale));
  }

  return { html, pageUrl: finalUrl, mp3Urls: extractMp3FromHtml(html, finalUrl) };
}

async function findCourseAudio(client, courseUrl, proxy, browserSession) {
  const locale = getLocale();

  if (!courseUrl?.trim()) {
    return { ok: false, message: t('main.courseUrlRequired', locale) };
  }

  const trimmed = courseUrl.trim();

  try {
    let page;

    if (browserSession) {
      page = await fetchCoursePageInBrowser(browserSession, trimmed, proxy);
      await refreshHttpClientFromBrowser(browserSession, proxy);
    } else {
      page = await fetchCoursePageWithAxios(client, trimmed);
    }

    const mp3Urls = page.mp3Urls || [];

    if (!mp3Urls.length) {
      return { ok: false, message: t('audio.mp3NotFound', locale) };
    }

    const audioUrl = mp3Urls[0];
    const fileName = filenameFromUrl(audioUrl);

    return {
      ok: true,
      audioUrl,
      fileName,
      message: t('audio.found', locale),
    };
  } catch (err) {
    return {
      ok: false,
      message: err.message || t('audio.findFailed', locale),
    };
  }
}

function isHostedOnTobemagnetic(url) {
  try {
    const host = new URL(url).hostname.toLowerCase();
    return host.includes('tobemagnetic.com') || host.includes('mykajabi.com');
  } catch {
    return /tobemagnetic\.com|mykajabi\.com/i.test(String(url));
  }
}

function pickDownloadClient(authClient, url, proxy) {
  if (isHostedOnTobemagnetic(url)) {
    return authClient;
  }
  if (createProxyDownloadClient && proxy?.enabled) {
    const cdn = createProxyDownloadClient(proxy);
    if (cdn) return cdn;
  }
  return authClient;
}

function validateDownloadedAudio(data, contentType, locale) {
  if (String(contentType).toLowerCase().includes('text/html')) {
    throw new Error(t('audio.htmlInsteadOfMp3', locale));
  }
  if (data.length < MIN_MP3_BYTES) {
    throw new Error(
      t('audio.fileTooSmall', locale, { size: formatBytes(data.length, locale) })
    );
  }
}

async function saveDownloadedFile(data, destPath, locale, onProgress) {
  validateDownloadedAudio(data, '', locale);
  await fs.promises.mkdir(path.dirname(destPath), { recursive: true });
  await fs.promises.writeFile(destPath, data);
  onProgress?.({
    phase: 'done',
    message: t('audio.downloadDone', locale),
    percent: 100,
  });
  return { size: data.length, filePath: destPath };
}

async function downloadViaBrowserSession(
  browserSession,
  audioUrl,
  destPath,
  proxy,
  referer,
  onProgress
) {
  const locale = getLocale();
  await applyElectronProxy(browserSession, proxy);

  onProgress?.({
    phase: 'download',
    message: t('audio.downloading', locale),
    percent: 0,
  });

  const response = await browserSession.fetch(audioUrl, {
    method: 'GET',
    headers: {
      Accept: 'audio/mpeg,audio/*,*/*',
      'User-Agent': USER_AGENT,
      Referer: referer,
    },
  });

  if (!response.ok) {
    throw new Error(
      t('audio.httpDownloadError', locale, { status: response.status })
    );
  }

  const contentType = response.headers.get('content-type') || '';
  const data = Buffer.from(await response.arrayBuffer());
  validateDownloadedAudio(data, contentType, locale);
  return saveDownloadedFile(data, destPath, locale, onProgress);
}

async function downloadViaAxios(
  client,
  audioUrl,
  destPath,
  proxy,
  referer,
  onProgress
) {
  const locale = getLocale();
  const downloadClient = pickDownloadClient(client, audioUrl, proxy);

  onProgress?.({
    phase: 'download',
    message: t('audio.downloading', locale),
    percent: 0,
  });

  const response = await downloadClient.get(audioUrl, {
    responseType: 'arraybuffer',
    timeout: DOWNLOAD_REQUEST_TIMEOUT_MS,
    maxRedirects: 10,
    maxContentLength: Infinity,
    maxBodyLength: Infinity,
    validateStatus: () => true,
    proxy: false,
    headers: {
      Accept: 'audio/mpeg,audio/*,*/*',
      'User-Agent': USER_AGENT,
      Referer: referer,
    },
    onDownloadProgress: (event) => {
      const loaded = event.loaded || 0;
      const total = event.total || 0;
      if (loaded <= 0) return;
      const percent =
        total > 0 ? Math.min(100, Math.round((loaded / total) * 100)) : undefined;
      onProgress?.({
        phase: 'download',
        message:
          total > 0
            ? t('audio.downloadProgress', locale, {
                percent,
                received: formatBytes(loaded, locale),
                total: formatBytes(total, locale),
              })
            : t('audio.downloadProgressBytes', locale, {
                received: formatBytes(loaded, locale),
              }),
        percent: percent ?? 0,
      });
    },
  });

  if (response.status !== 200) {
    throw new Error(t('audio.httpDownloadError', locale, { status: response.status }));
  }

  const contentType = String(response.headers['content-type'] || '');
  const data = Buffer.from(response.data || []);
  validateDownloadedAudio(data, contentType, locale);
  return saveDownloadedFile(data, destPath, locale, onProgress);
}

async function downloadCourseAudio(client, audioUrl, destPath, proxy, onProgress, options = {}) {
  const { browserSession, refererUrl } = options;
  const referer = refererUrl?.trim() || 'https://login.tobemagnetic.com/';

  let authClient = client;
  if (browserSession) {
    authClient = await refreshHttpClientFromBrowser(browserSession, proxy);
  }

  if (browserSession && isHostedOnTobemagnetic(audioUrl)) {
    try {
      return await downloadViaBrowserSession(
        browserSession,
        audioUrl,
        destPath,
        proxy,
        referer,
        onProgress
      );
    } catch (browserErr) {
      const is403 =
        /403/.test(String(browserErr.message)) ||
        browserErr.message?.includes('403');
      if (!is403) throw browserErr;
    }
  }

  return downloadViaAxios(
    authClient,
    audioUrl,
    destPath,
    proxy,
    referer,
    onProgress
  );
}

module.exports = {
  findCourseAudio,
  downloadCourseAudio,
  extractMp3FromHtml,
  filenameFromUrl,
};
