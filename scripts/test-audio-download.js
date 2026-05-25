/**
 * Полный цикл: вход, поиск аудио, скачивание.
 * TBM_EMAIL, TBM_PASSWORD, TBM_COURSE_URL — обязательны.
 * Прокси: TBM_PROXY_HOST + TBM_PROXY_PORT (опционально).
 */
const path = require('path');
const { app } = require('electron');
const { authenticate } = require('../src/auth');
const {
  setLessonInput,
  setAudioDiscovery,
  getHttpClient,
  getBrowserSession,
  clearSession,
} = require('../src/session');
const { findCourseAudio, downloadCourseAudio } = require('../src/audio');

const email = process.env.TBM_EMAIL;
const password = process.env.TBM_PASSWORD;
const courseUrl = process.env.TBM_COURSE_URL?.trim();

const proxyHost = process.env.TBM_PROXY_HOST?.trim();
const proxyPort = Number(process.env.TBM_PROXY_PORT);
const proxy =
  proxyHost && Number.isFinite(proxyPort) && proxyPort > 0
    ? { enabled: true, host: proxyHost, port: proxyPort }
    : { enabled: false, host: '', port: 0 };

app.on('window-all-closed', () => app.quit());

app.whenReady().then(async () => {
  if (!email || !password || !courseUrl) {
    console.error('Set TBM_EMAIL, TBM_PASSWORD, and TBM_COURSE_URL');
    app.quit();
    process.exit(1);
  }

  clearSession();
  const auth = await authenticate({ username: email, password, proxy });
  if (!auth.success) {
    console.error(auth.message);
    app.quit();
    process.exit(1);
  }

  setLessonInput(courseUrl);
  const client = getHttpClient();
  const browserSession = getBrowserSession();
  const found = await findCourseAudio(client, courseUrl, proxy, browserSession);
  console.log('find:', found);
  if (!found.ok) {
    app.quit();
    process.exit(1);
  }

  setAudioDiscovery({ audioUrl: found.audioUrl, fileName: found.fileName });
  const outDir = path.join(__dirname, 'audio-test-out');
  const destPath = path.join(outDir, found.fileName);

  const downloaded = await downloadCourseAudio(
    client,
    found.audioUrl,
    destPath,
    proxy,
    (p) => console.log('[progress]', p.phase, p.message || ''),
    { browserSession, refererUrl: courseUrl }
  );

  console.log('download:', downloaded);
  app.quit();
  process.exit(0);
});
