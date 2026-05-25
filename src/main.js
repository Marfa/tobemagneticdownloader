const { app, BrowserWindow, ipcMain, shell, dialog } = require('electron');
const fs = require('fs');

const GITHUB_REPO_URL = 'https://github.com/Marfa/tobemagneticdownloader';
const GITHUB_RELEASES_URL = 'https://github.com/Marfa/tobemagneticdownloader/releases';
const ALLOWED_EXTERNAL_URLS = new Set([GITHUB_REPO_URL, GITHUB_RELEASES_URL]);
const path = require('path');
const { authenticate } = require('./auth');
const { readSettings, saveSettings, clearAuthCredentials } = require('./settings');
const {
  setLessonInput,
  getSession,
  clearSession,
  getHttpClient,
  getBrowserSession,
  clearBrowserSession,
} = require('./session');
const { findCourseAudio, downloadCourseAudio } = require('./audio');
const { setAudioDiscovery } = require('./session');
const { t, getLocale } = require('./i18n');
const { getAppVersion } = require('./version');
const { checkForUpdate } = require('./update-check');

let mainWindow;

function resolveWindowIcon() {
  const candidates = [
    path.join(__dirname, '..', 'assets', 'icons', 'icon.png'),
    path.join(__dirname, '..', 'assets', 'icons', 'icon.ico'),
  ];
  for (const candidate of candidates) {
    if (fs.existsSync(candidate)) return candidate;
  }
  return undefined;
}

function createWindow() {
  const windowOptions = {
    title: 'To Be Magnetic Downloader',
    width: 440,
    height: 820,
    resizable: false,
    autoHideMenuBar: true,
    backgroundColor: '#f5f0e8',
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false,
    },
  };

  const iconPath = resolveWindowIcon();
  if (iconPath) windowOptions.icon = iconPath;

  mainWindow = new BrowserWindow(windowOptions);

  mainWindow.loadFile(path.join(__dirname, 'renderer', 'index.html'));
}

function sendDownloadProgress(payload) {
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.webContents.send('audio:progress', payload);
  }
}

function getDefaultDownloadDir() {
  const { settings } = readSettings();
  return settings.lastDownloadDir || app.getPath('downloads');
}

app.whenReady().then(createWindow);

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});

app.on('activate', () => {
  if (BrowserWindow.getAllWindows().length === 0) createWindow();
});

ipcMain.handle('settings:get', () => {
  const { settings, fileExists } = readSettings();
  return { settings, fileExists };
});

ipcMain.handle('settings:save', (_event, partial) => saveSettings(partial));

ipcMain.handle('session:setLesson', (_event, rawInput) => {
  const result = setLessonInput(rawInput);
  if (result.ok) {
    saveSettings({
      courseUrl: result.courseUrl,
      lessonInput: result.lessonInput,
    });
  }
  return result;
});

ipcMain.handle('session:get', () => getSession());

ipcMain.handle('audio:find', async () => {
  const client = getHttpClient();
  const { courseUrl } = getSession();
  const locale = getLocale();

  if (!client) {
    return { ok: false, message: t('main.loginRequired', locale) };
  }
  if (!courseUrl) {
    return { ok: false, message: t('main.courseUrlRequired', locale) };
  }

  const { settings } = readSettings();
  const browserSession = getBrowserSession();
  const result = await findCourseAudio(
    client,
    courseUrl,
    settings.proxy,
    browserSession
  );

  if (result.ok) {
    setAudioDiscovery({
      audioUrl: result.audioUrl,
      fileName: result.fileName,
    });
  }

  return result;
});

ipcMain.handle('audio:download', async () => {
  const client = getHttpClient();
  const { audioUrl, audioFileName, courseUrl } = getSession();
  const locale = getLocale();

  if (!client) {
    return { ok: false, message: t('main.loginRequired', locale) };
  }
  if (!audioUrl) {
    return { ok: false, message: t('audio.notFoundYet', locale) };
  }

  const defaultDir = getDefaultDownloadDir();
  const fileName = audioFileName || 'audio.mp3';
  const { canceled, filePath } = await dialog.showSaveDialog(mainWindow, {
    title: t('main.folderDialogTitle', locale),
    defaultPath: path.join(defaultDir, fileName),
    filters: [{ name: 'MP3', extensions: ['mp3'] }],
  });

  if (canceled || !filePath) {
    return {
      ok: false,
      canceled: true,
      message: t('renderer.downloadCanceled', locale),
    };
  }

  const destPath = filePath;
  const destDir = path.dirname(destPath);

  sendDownloadProgress({
    phase: 'prepare',
    message: t('main.prepareDownload', locale),
    percent: 0,
  });

  try {
    const { settings } = readSettings();
    const browserSession = getBrowserSession();
    await downloadCourseAudio(
      client,
      audioUrl,
      destPath,
      settings.proxy,
      (progress) => sendDownloadProgress(progress),
      { browserSession, refererUrl: courseUrl }
    );

    saveSettings({ lastDownloadDir: destDir });

    return {
      ok: true,
      message: t('audio.downloadDone', locale),
      destDir,
      filePath: destPath,
    };
  } catch (err) {
    const message = err.message || t('main.downloadError', locale);
    sendDownloadProgress({ phase: 'error', message });
    return { ok: false, message };
  }
});

ipcMain.handle('app:logout', async () => {
  clearAuthCredentials();
  clearSession();
  await clearBrowserSession();
  return { ok: true };
});

ipcMain.handle('app:getVersion', () => getAppVersion());

ipcMain.handle('app:checkForUpdate', () => checkForUpdate());

ipcMain.handle('app:openExternal', async (_event, url) => {
  if (ALLOWED_EXTERNAL_URLS.has(url)) {
    await shell.openExternal(url);
    return { ok: true };
  }
  return { ok: false };
});

ipcMain.handle('auth:login', async (_event, payload) => {
  try {
    const result = await authenticate(payload);
    return result;
  } catch (err) {
    return {
      success: false,
      message: err.message || t('auth.unknown', getLocale()),
    };
  }
});
