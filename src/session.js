const { session: electronSessionModule } = require('electron');
const { t, getLocale } = require('./i18n');

const BROWSER_PARTITION = 'persist:tobemagnetic';

const session = {
  courseUrl: null,
  httpClient: null,
  audioUrl: null,
  audioFileName: null,
  browserPartition: BROWSER_PARTITION,
};

function setAuthenticatedClient(client) {
  session.httpClient = client;
}

function getHttpClient() {
  return session.httpClient;
}

function isValidCourseUrl(rawInput) {
  const trimmed = String(rawInput ?? '').trim();
  return /^https?:\/\//i.test(trimmed);
}

function setLessonInput(rawInput) {
  const courseUrl = String(rawInput ?? '').trim();
  if (!isValidCourseUrl(courseUrl)) {
    return {
      ok: false,
      message: t('session.courseUrlInvalid', getLocale()),
    };
  }

  session.courseUrl = courseUrl;
  session.audioUrl = null;
  session.audioFileName = null;

  return { ok: true, courseUrl, lessonInput: courseUrl };
}

function setAudioDiscovery({ audioUrl, fileName }) {
  session.audioUrl = audioUrl;
  session.audioFileName = fileName;
}

function getSession() {
  return {
    courseUrl: session.courseUrl,
    lessonInput: session.courseUrl,
    audioUrl: session.audioUrl,
    audioFileName: session.audioFileName,
    authenticated: Boolean(session.httpClient),
  };
}

function getBrowserSession() {
  if (!session.browserPartition) return null;
  return electronSessionModule.fromPartition(session.browserPartition);
}

async function clearBrowserSession() {
  const ses = getBrowserSession();
  if (ses) {
    try {
      await ses.clearStorageData();
    } catch {
      /* ignore */
    }
  }
}

function clearSession() {
  session.courseUrl = null;
  session.httpClient = null;
  session.audioUrl = null;
  session.audioFileName = null;
}

module.exports = {
  BROWSER_PARTITION,
  setAuthenticatedClient,
  getHttpClient,
  getBrowserSession,
  setLessonInput,
  setAudioDiscovery,
  getSession,
  clearSession,
  clearBrowserSession,
};
