/**
 * Проверка доступности страницы входа (без учётных данных в коде).
 * Опционально: TBM_PROXY_HOST, TBM_PROXY_PORT.
 */
const axios = require('axios');
const { SocksProxyAgent } = require('socks-proxy-agent');

const LOGIN_URL = 'https://login.tobemagnetic.com/login';

async function main() {
  const proxyHost = process.env.TBM_PROXY_HOST?.trim();
  const proxyPort = Number(process.env.TBM_PROXY_PORT);
  const config = { timeout: 30000, validateStatus: () => true };

  if (proxyHost && Number.isFinite(proxyPort) && proxyPort > 0) {
    const agent = new SocksProxyAgent(`socks5://${proxyHost}:${proxyPort}`);
    config.httpAgent = agent;
    config.httpsAgent = agent;
    config.proxy = false;
  }

  const res = await axios.get(LOGIN_URL, config);
  console.log('status', res.status, 'bytes', String(res.data).length);
}

main().catch((err) => {
  console.error(err.message);
  process.exit(1);
});
