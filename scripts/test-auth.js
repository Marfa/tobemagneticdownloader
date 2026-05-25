/**
 * Проверка входа. Задайте TBM_EMAIL и TBM_PASSWORD.
 * Прокси: TBM_PROXY_HOST, TBM_PROXY_PORT (включите чекбокс через enabled в коде ниже).
 */
const { app } = require('electron');
const { authenticate } = require('../src/auth');

const email = process.env.TBM_EMAIL;
const password = process.env.TBM_PASSWORD;

if (!email || !password) {
  console.error('Set TBM_EMAIL and TBM_PASSWORD');
  process.exit(1);
}

const proxyHost = process.env.TBM_PROXY_HOST?.trim();
const proxyPort = Number(process.env.TBM_PROXY_PORT);
const proxy =
  proxyHost && Number.isFinite(proxyPort) && proxyPort > 0
    ? { enabled: true, host: proxyHost, port: proxyPort }
    : { enabled: false, host: '', port: 0 };

app.on('window-all-closed', () => app.quit());

app.whenReady().then(async () => {
  const result = await authenticate({ username: email, password, proxy });
  console.log(result);
  app.quit();
  process.exit(result.success ? 0 : 1);
});
