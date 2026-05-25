const axios = require('axios');
const { BrowserWindow, session } = require('electron');
const { SocksProxyAgent } = require('socks-proxy-agent');
const { CookieJar } = require('tough-cookie');
const { HttpCookieAgent, HttpsCookieAgent } = require('http-cookie-agent/http');
const { setAuthenticatedClient } = require('./session');
const { t, getLocale } = require('./i18n');
const { isLoginPageUrl } = require('./url-utils');

const LOGIN_URL = 'https://login.tobemagnetic.com/login';
const AUTH_TIMEOUT_MS = 180000;
const SHOW_AUTH_WINDOW = process.env.TBM_AUTH_VISIBLE === '1';

function normalizeProxy(proxy) {
  if (!proxy?.enabled) {
    return { enabled: false, host: '', port: 0 };
  }

  const host = String(proxy?.host ?? '').trim();
  const port = Number(proxy?.port);

  if (!host || !Number.isFinite(port) || port < 1 || port > 65535) {
    throw new Error(t('auth.proxyInvalid', getLocale()));
  }

  return { enabled: true, host, port };
}

function createClient(proxy, existingJar) {
  const jar = existingJar || new CookieJar();
  const cookieOptions = { cookies: { jar } };

  let httpAgent;
  let httpsAgent;

  if (proxy.enabled) {
    const socksAgent = new SocksProxyAgent(`socks5://${proxy.host}:${proxy.port}`);
    httpAgent = new HttpCookieAgent({ ...cookieOptions, agent: socksAgent });
    httpsAgent = new HttpsCookieAgent({ ...cookieOptions, agent: socksAgent });
  } else {
    httpAgent = new HttpCookieAgent(cookieOptions);
    httpsAgent = new HttpsCookieAgent(cookieOptions);
  }

  const client = axios.create({
    httpAgent,
    httpsAgent,
    proxy: false,
    maxRedirects: 10,
    timeout: 60000,
    maxContentLength: Infinity,
    maxBodyLength: Infinity,
    validateStatus: () => true,
    headers: {
      'User-Agent':
        'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
      Accept:
        'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
      'Accept-Language': 'en-US,en;q=0.9',
    },
  });

  return { client, jar };
}

function createProxyDownloadClient(proxy) {
  const effectiveProxy = normalizeProxy(proxy);
  if (!effectiveProxy.enabled) return null;

  const socksAgent = new SocksProxyAgent(
    `socks5://${effectiveProxy.host}:${effectiveProxy.port}`
  );

  return axios.create({
    httpAgent: socksAgent,
    httpsAgent: socksAgent,
    proxy: false,
    maxRedirects: 10,
    timeout: 600000,
    maxContentLength: Infinity,
    maxBodyLength: Infinity,
    validateStatus: () => true,
    headers: {
      'User-Agent':
        'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
      Accept: 'audio/mpeg,audio/*,*/*',
    },
  });
}

async function applyElectronProxy(electronSession, proxy) {
  const effectiveProxy = normalizeProxy(proxy);
  if (effectiveProxy.enabled) {
    await electronSession.setProxy({
      proxyRules: `socks5://${effectiveProxy.host}:${effectiveProxy.port}`,
      proxyBypassRules: '<local>',
    });
  } else {
    await electronSession.setProxy({ mode: 'direct' });
  }
  return effectiveProxy;
}

async function syncSessionCookies(electronSession, jar) {
  const cookies = await electronSession.cookies.get({});
  for (const c of cookies) {
    const domain = c.domain.startsWith('.') ? c.domain.slice(1) : c.domain;
    const protocol = c.secure ? 'https' : 'http';
    const url = `${protocol}://${domain}${c.path || '/'}`;
    try {
      await jar.setCookie(`${c.name}=${c.value}`, url);
    } catch {
      /* skip invalid cookie */
    }
  }
}

function isKajabiSuccessUrl(url) {
  const lower = String(url || '').toLowerCase();
  if (!lower.includes('tobemagnetic.com') && !lower.includes('mykajabi.com')) {
    return false;
  }
  if (isLoginPageUrl(url)) return false;
  return (
    lower.includes('/library') ||
    lower.includes('/products') ||
    lower.includes('/dashboard') ||
    lower.includes('/account')
  );
}

function isAbortError(errorCode, errorDescription) {
  if (errorCode === -3) return true;
  const text = String(errorDescription || '').toLowerCase();
  return text.includes('err_aborted') || text.includes('aborted');
}

function delay(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function isKajabiLoggedIn(electronSession) {
  const cookies = await electronSession.cookies.get({});
  return cookies.some(
    (c) =>
      (c.domain.includes('kajabi') || c.domain.includes('tobemagnetic')) &&
      c.name !== '__cf_bm' &&
      !c.name.startsWith('__cf') &&
      (c.name.includes('session') ||
        c.name.includes('_kjb') ||
        c.name === 'remember_member_token')
  );
}

async function authenticateWithBrowser({ username, password, proxy }) {
  const locale = getLocale();

  if (!username?.trim() || !password) {
    throw new Error(t('auth.credentialsRequired', locale));
  }

  const effectiveProxy = normalizeProxy(proxy);
  const { BROWSER_PARTITION } = require('./session');
  const electronSession = session.fromPartition(BROWSER_PARTITION);
  await applyElectronProxy(electronSession, proxy);

  return new Promise((resolve, reject) => {
    let finished = false;
    let loginSubmitAttempted = false;
    let loginPending = false;
    let pageReadyScheduled = false;

    const win = new BrowserWindow({
      show: false,
      width: 480,
      height: 720,
      autoHideMenuBar: true,
      webPreferences: {
        session: electronSession,
        nodeIntegration: false,
        contextIsolation: true,
        backgroundThrottling: false,
      },
    });

    if (SHOW_AUTH_WINDOW) {
      win.show();
    }

    const timeout = setTimeout(() => {
      finish(() =>
        reject(new Error(t('auth.timeout', locale, { detail: t('auth.timeoutDetailLogin', locale) })))
      );
    }, AUTH_TIMEOUT_MS);

    const finish = (fn) => {
      if (finished) return;
      finished = true;
      clearTimeout(timeout);
      if (!win.isDestroyed()) win.destroy();
      fn();
    };

    async function getPageState() {
      try {
        return await win.webContents.executeJavaScript(`(() => {
          const text = document.body?.innerText || '';
          const title = document.title || '';
          return {
            url: location.href,
            title,
            blocked: /cloudflare|you have been blocked|attention required/i.test(title + ' ' + text),
            hasLoginForm: !!document.querySelector('input[type="password"]'),
          };
        })()`);
      } catch {
        return {
          url: win.webContents.getURL(),
          blocked: false,
          hasLoginForm: false,
        };
      }
    }

    function waitForNavigation(timeoutMs) {
      return new Promise((resolve) => {
        const startedUrl = win.webContents.getURL();
        const timer = setTimeout(() => resolve(false), timeoutMs);
        const handler = () => {
          if (win.webContents.getURL() === startedUrl) return;
          clearTimeout(timer);
          win.webContents.removeListener('did-navigate', handler);
          win.webContents.removeListener('did-navigate-in-page', handler);
          resolve(true);
        };
        win.webContents.on('did-navigate', handler);
        win.webContents.on('did-navigate-in-page', handler);
      });
    }

    async function waitForLoginFormReady(timeoutMs = 45000) {
      const started = Date.now();
      while (Date.now() - started < timeoutMs) {
        if (finished) return false;
        try {
          const ready = await win.webContents.executeJavaScript(`(() => {
            const emailEl = document.querySelector(
              'input[type="email"], input[name="email"], input[name="member[email]"]'
            );
            const passEl = document.querySelector('input[type="password"]');
            if (!emailEl || !passEl) return false;
            const emailOk = emailEl.offsetWidth > 0 && !emailEl.disabled;
            const passOk = passEl.offsetWidth > 0 && !passEl.disabled;
            return emailOk && passOk && document.readyState === 'complete';
          })()`);
          if (ready) return true;
        } catch {
          /* page still loading */
        }
        await delay(350);
      }
      return false;
    }

    async function waitForKajabiLogin(timeoutMs = 35000) {
      const started = Date.now();
      while (Date.now() - started < timeoutMs) {
        if (finished) return false;
        if (await isKajabiLoggedIn(electronSession)) return true;

        const state = await getPageState();
        const url = state.url || win.webContents.getURL();
        if (
          !state.blocked &&
          !state.hasLoginForm &&
          !isLoginPageUrl(url) &&
          (url.includes('tobemagnetic.com') || url.includes('mykajabi.com'))
        ) {
          return true;
        }
        await delay(400);
      }
      return false;
    }

    async function readLoginError() {
      try {
        return await win.webContents.executeJavaScript(`(() => {
          const selectors = [
            '.alert-danger:not(.hidden)',
            '.error:not(.hidden)',
            '[role="alert"]',
            '.form-error',
            '.flash-error',
            '.parsley-errors-list',
            '.field-error',
          ];
          for (const sel of selectors) {
            const el = document.querySelector(sel);
            if (!el) continue;
            const text = (el.innerText || '').trim();
            if (text.length < 4 || text.length > 200) continue;
            if (!/invalid|incorrect|wrong|unable|password|email|credentials/i.test(text)) {
              continue;
            }
            const rect = el.getBoundingClientRect();
            if (rect.width > 0 && rect.height > 0) return text;
          }
          return '';
        })()`);
      } catch {
        return '';
      }
    }

    async function submitLoginForm() {
      return win.webContents.executeJavaScript(`(function (email, pass) {
        const emailEl = document.querySelector(
          'input[type="email"], input[name="email"], input[name="member[email]"], input[id*="email" i]'
        );
        const passEl = document.querySelector(
          'input[type="password"], input[name="member[password]"], input[name="password"]'
        );
        if (!emailEl || !passEl) return { ok: false, reason: 'no-fields' };
        emailEl.focus();
        emailEl.value = email;
        emailEl.dispatchEvent(new Event('input', { bubbles: true }));
        emailEl.dispatchEvent(new Event('change', { bubbles: true }));
        passEl.focus();
        passEl.value = pass;
        passEl.dispatchEvent(new Event('input', { bubbles: true }));
        passEl.dispatchEvent(new Event('change', { bubbles: true }));
        const remember = document.querySelector(
          'input[type="checkbox"][name*="remember" i], #remember_me, input[name="member[remember_me]"]'
        );
        if (remember && !remember.checked) remember.click();
        const form = emailEl.closest('form') || passEl.closest('form');
        const btn = document.querySelector(
          'button[type="submit"], input[type="submit"], button[data-testid="login-button"], form button'
        );
        if (btn) {
          btn.click();
          return { ok: true, method: 'button' };
        }
        if (form) {
          if (typeof form.requestSubmit === 'function') form.requestSubmit();
          else form.submit();
          return { ok: true, method: 'form' };
        }
        passEl.dispatchEvent(
          new KeyboardEvent('keydown', { key: 'Enter', code: 'Enter', bubbles: true })
        );
        return { ok: true, method: 'enter' };
      })(${JSON.stringify(username.trim())}, ${JSON.stringify(password)})`);
    }

    async function finishAuthSuccess() {
      const jar = new CookieJar();
      await syncSessionCookies(electronSession, jar);
      const { client } = createClient(effectiveProxy, jar);
      setAuthenticatedClient(client);
      finish(() =>
        resolve({
          success: true,
          message: t('auth.success', locale),
        })
      );
    }

    function loadUrlSafely(targetUrl, timeoutMs = 90000) {
      return new Promise((resolve, reject) => {
        let settled = false;

        const settle = (fn) => {
          if (settled || finished) return;
          settled = true;
          clearTimeout(timer);
          win.webContents.removeListener('did-finish-load', onFinish);
          win.webContents.removeListener('did-fail-load', onFail);
          fn();
        };

        const timer = setTimeout(() => {
          settle(() =>
            reject(new Error(t('auth.timeout', locale, { detail: targetUrl })))
          );
        }, timeoutMs);

        const onFinish = () => {
          const current = win.webContents.getURL();
          if (current === targetUrl || current.startsWith(targetUrl)) {
            settle(resolve);
          }
        };

        const onFail = (_event, errorCode, errorDescription, validatedURL, isMainFrame) => {
          if (!isMainFrame) return;
          if (isAbortError(errorCode, errorDescription)) return;
          if (isKajabiSuccessUrl(validatedURL)) return;
          settle(() =>
            reject(
              new Error(
                t('auth.networkError', locale, {
                  detail: `${errorCode} ${errorDescription} (${validatedURL})`,
                  proxyHint: effectiveProxy.enabled
                    ? t('auth.networkErrorProxyHint', locale)
                    : '',
                })
              )
            )
          );
        };

        win.webContents.on('did-finish-load', onFinish);
        win.webContents.on('did-fail-load', onFail);

        win.loadURL(targetUrl).catch((err) => {
          if (isAbortError(null, err?.message)) return;
          settle(() => reject(err));
        });
      });
    }

    async function proceedAfterKajabiLogin() {
      if (finished) return;
      if (!(await isKajabiLoggedIn(electronSession))) {
        finish(() => reject(new Error(t('auth.sessionFailed', locale))));
        return;
      }
      await finishAuthSuccess();
    }

    function schedulePageReady() {
      if (pageReadyScheduled || finished) return;
      pageReadyScheduled = true;
      setTimeout(() => {
        pageReadyScheduled = false;
        handlePageReady().catch((err) => {
          if (!isAbortError(null, err?.message)) {
            finish(() => reject(err));
          }
        });
      }, 500);
    }

    async function handlePageReady() {
      if (finished || loginPending) return;

      const state = await getPageState();
      const url = state.url || win.webContents.getURL();

      if (state.blocked) {
        finish(() => reject(new Error(t('auth.cloudflareBlocked', locale))));
        return;
      }

      const onLoginHost =
        url.includes('login.tobemagnetic.com') || url.includes('mykajabi.com');

      if (state.hasLoginForm && onLoginHost && isLoginPageUrl(url)) {
        if (!loginSubmitAttempted) {
          const formReady = await waitForLoginFormReady();
          if (!formReady) {
            finish(() => reject(new Error(t('auth.formNotFound', locale))));
            return;
          }

          loginSubmitAttempted = true;
          loginPending = true;
          const submitted = await submitLoginForm();
          if (!submitted.ok) {
            loginPending = false;
            finish(() => reject(new Error(t('auth.formNotFound', locale))));
            return;
          }

          await waitForNavigation(25000);
          const loggedIn = await waitForKajabiLogin(35000);
          loginPending = false;

          if (loggedIn) {
            await proceedAfterKajabiLogin();
            return;
          }

          const loginError = await readLoginError();
          if (loginError) {
            finish(() => reject(new Error(loginError)));
            return;
          }
          finish(() => reject(new Error(t('auth.invalidCredentials', locale))));
        }
        return;
      }

      if (isKajabiSuccessUrl(url) || (onLoginHost && !state.hasLoginForm)) {
        await proceedAfterKajabiLogin();
      }
    }

    win.webContents.on('did-finish-load', () => {
      schedulePageReady();
    });

    win.webContents.on(
      'did-fail-load',
      (_event, errorCode, errorDescription, validatedURL, isMainFrame) => {
        if (finished || !isMainFrame) return;
        if (isAbortError(errorCode, errorDescription)) return;
        if (isKajabiSuccessUrl(validatedURL)) return;
        finish(() =>
          reject(
            new Error(
              t('auth.networkError', locale, {
                detail: `${errorCode} ${errorDescription} (${validatedURL})`,
                proxyHint: effectiveProxy.enabled
                  ? t('auth.networkErrorProxyHint', locale)
                  : '',
              })
            )
          )
        );
      }
    );

    loadUrlSafely(LOGIN_URL).catch((err) => {
      if (!isAbortError(null, err?.message)) {
        finish(() => reject(err));
      }
    });
  });
}

async function authenticate(payload) {
  const locale = getLocale();
  try {
    return await authenticateWithBrowser(payload);
  } catch (err) {
    if (err.code === 'ECONNREFUSED' || err.code === 'ENOTFOUND') {
      throw new Error(
        t('auth.networkError', locale, {
          detail: err.message,
          proxyHint: payload?.proxy?.enabled
            ? t('auth.networkErrorProxyHint', locale)
            : '',
        })
      );
    }
    throw err;
  }
}

async function refreshHttpClientFromBrowser(browserSession, proxy) {
  const jar = new CookieJar();
  await syncSessionCookies(browserSession, jar);
  const { client } = createClient(normalizeProxy(proxy), jar);
  setAuthenticatedClient(client);
  return client;
}

module.exports = {
  authenticate,
  LOGIN_URL,
  normalizeProxy,
  createProxyDownloadClient,
  applyElectronProxy,
  syncSessionCookies,
  createClient,
  isAbortError,
  refreshHttpClientFromBrowser,
};
