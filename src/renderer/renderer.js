const form = document.getElementById('login-form');
const stepLogin = document.getElementById('step-login');
const stepLesson = document.getElementById('step-lesson');
const stepAudio = document.getElementById('step-audio');
const subtitle = document.getElementById('subtitle');
const stepSuccess = document.getElementById('step-success');
const useProxy = document.getElementById('use-proxy');
const rememberLogin = document.getElementById('remember-login');
const proxyFields = document.getElementById('proxy-fields');
const proxyHost = document.getElementById('proxy-host');
const proxyPort = document.getElementById('proxy-port');
const statusEl = document.getElementById('status');
const submitBtn = document.getElementById('submit-btn');
const lessonInput = document.getElementById('course-url');
const lessonNextBtn = document.getElementById('lesson-next-btn');
const lessonBackBtn = document.getElementById('lesson-back-btn');
const logoutBtn = document.getElementById('logout-btn');
const audioFoundNotice = document.getElementById('audio-found-notice');
const audioSearchStatus = document.getElementById('audio-search-status');
const downloadAudioBtn = document.getElementById('download-audio-btn');
const audioStatus = document.getElementById('audio-status');
const audioBackBtn = document.getElementById('audio-back-btn');
const logoutBtnAudio = document.getElementById('logout-btn-audio');

let successHideTimer = null;
let removeProgressListener = null;
let audioBusy = false;

const inputValidation = window.TbmInputValidation;

function tt(key, params) {
  if (!window.TbmLocale?.t) return key;
  const safeParams = params && typeof params === 'object' ? params : {};
  return window.TbmLocale.t(key, safeParams);
}

function resolveValidationMessage(result) {
  if (result?.ok || !result?.messageKey) return result;
  const params = { ...(result.messageParams || {}) };
  if (params.field) {
    params.field = tt(params.field);
  }
  return { ...result, message: tt(result.messageKey, params) };
}

function storeI18nKey(el, attr, datasetProp) {
  const fromAttr = el.getAttribute(attr);
  if (fromAttr && fromAttr.includes('.')) {
    el.dataset[datasetProp] = fromAttr;
  }
}

function cacheI18nKeys() {
  document.querySelectorAll('[data-i18n]').forEach((el) => {
    storeI18nKey(el, 'data-i18n', 'i18nKey');
  });
  document.querySelectorAll('[data-i18n-html]').forEach((el) => {
    storeI18nKey(el, 'data-i18n-html', 'i18nHtmlKey');
  });
  document.querySelectorAll('[data-i18n-placeholder]').forEach((el) => {
    storeI18nKey(el, 'data-i18n-placeholder', 'i18nPlaceholderKey');
  });
  document.querySelectorAll('[data-i18n-title]').forEach((el) => {
    storeI18nKey(el, 'data-i18n-title', 'i18nTitleKey');
  });
  document.querySelectorAll('[data-i18n-aria]').forEach((el) => {
    storeI18nKey(el, 'data-i18n-aria', 'i18nAriaKey');
  });
}

function hasNestedI18nChild(el, attr) {
  return [...el.querySelectorAll(attr)].some((node) => node !== el);
}

function updateLangButton() {
  const langBtn = document.getElementById('lang-btn');
  if (!langBtn || !window.TbmLocale) return;

  const other = window.TbmLocale.otherLocale();
  const label = langBtn.querySelector('.lang-btn-label');
  const text = other === 'en' ? tt('ui.lang.switchToEn') : tt('ui.lang.switchToRu');
  if (label) label.textContent = text;
  else langBtn.textContent = text;
  const switchLabel =
    other === 'en' ? tt('ui.lang.switchAriaToEn') : tt('ui.lang.switchAriaToRu');
  langBtn.setAttribute('aria-label', switchLabel);
  langBtn.title = switchLabel;
}

function applyLocale() {
  if (!window.TbmLocale?.t) return;

  try {
    cacheI18nKeys();
    const locale = window.TbmLocale.getLocale() ?? 'ru';
    document.documentElement.lang = locale;

    document.querySelectorAll('[data-i18n]').forEach((el) => {
      if (hasNestedI18nChild(el, '[data-i18n]')) return;
      const key = el.dataset.i18nKey;
      if (key) el.textContent = tt(key);
    });
    document.querySelectorAll('[data-i18n-html]').forEach((el) => {
      if (hasNestedI18nChild(el, '[data-i18n-html]')) return;
      const key = el.dataset.i18nHtmlKey;
      if (key) el.innerHTML = tt(key);
    });
    document.querySelectorAll('[data-i18n-placeholder]').forEach((el) => {
      const key = el.dataset.i18nPlaceholderKey;
      if (key) el.placeholder = tt(key);
    });
    document.querySelectorAll('[data-i18n-title]').forEach((el) => {
      const key = el.dataset.i18nTitleKey;
      if (key) el.title = tt(key);
    });
    document.querySelectorAll('[data-i18n-aria]').forEach((el) => {
      const key = el.dataset.i18nAriaKey;
      if (key) el.setAttribute('aria-label', tt(key));
    });

    updateLangButton();
    updateNoticeLabel();

    if (!stepLogin.classList.contains('hidden')) {
      subtitle.textContent = tt('ui.login.subtitle');
    }
    if (
      !stepLesson.classList.contains('hidden') &&
      !stepSuccess.classList.contains('step-success--error') &&
      !stepSuccess.classList.contains('hidden')
    ) {
      stepSuccess.textContent = tt('ui.lesson.authSuccess');
    }
  } catch (err) {
    console.error('applyLocale failed', err);
  }
}

async function persistLocale() {
  if (!window.tbmDownloader?.saveSettings || !window.TbmLocale) return;
  try {
    await window.tbmDownloader.saveSettings({ locale: window.TbmLocale.getLocale() });
  } catch (err) {
    console.error('save locale failed', err);
  }
}

function refreshStepCopy() {
  if (!stepLogin.classList.contains('hidden')) {
    subtitle.textContent = tt('ui.login.subtitle');
  }
  if (
    !stepLesson.classList.contains('hidden') &&
    !stepSuccess.classList.contains('hidden') &&
    !stepSuccess.classList.contains('step-success--error')
  ) {
    stepSuccess.textContent = tt('ui.lesson.authSuccess');
  }
}

function onLangButtonClick() {
  if (!window.TbmLocale?.toggleLocale) return;

  window.TbmLocale.toggleLocale();
  applyLocale();
  refreshStepCopy();
  persistLocale();
}

function getProxyFromForm() {
  return {
    enabled: useProxy.checked,
    host: proxyHost.value.trim(),
    port: Number(proxyPort.value) || 0,
  };
}

async function saveProxySettings() {
  if (!window.tbmDownloader?.saveSettings) return;
  await window.tbmDownloader.saveSettings({ proxy: getProxyFromForm() });
}

function applyProxyToForm(proxy) {
  useProxy.checked = Boolean(proxy?.enabled);
  proxyHost.value = proxy?.host || '';
  proxyPort.value = proxy?.enabled && proxy?.port ? String(proxy.port) : '';
  proxyFields.classList.toggle('hidden', !useProxy.checked);
}

function hasLessonInputValue() {
  return lessonInput.value.trim().length > 0;
}

function updateLessonNextVisibility() {
  lessonNextBtn.classList.toggle('hidden', !hasLessonInputValue());
}

function scheduleHideSuccessMessage() {
  if (successHideTimer) clearTimeout(successHideTimer);
  stepSuccess.classList.remove('hidden');
  successHideTimer = setTimeout(() => {
    stepSuccess.classList.add('hidden');
  }, 10000);
}

function hideAllSteps() {
  stepLogin.classList.add('hidden');
  stepLesson.classList.add('hidden');
  stepAudio.classList.add('hidden');
}

function showAudioStatus(message, type = 'success') {
  audioStatus.textContent = message;
  audioStatus.className = `status ${type}`;
  audioStatus.classList.remove('hidden');
}

function clearAudioStatus() {
  audioStatus.classList.add('hidden');
  audioStatus.textContent = '';
}

function showAudioSearchStatus(message, type = 'success') {
  audioSearchStatus.textContent = message;
  audioSearchStatus.className = `status ${type}`;
  audioSearchStatus.classList.remove('hidden');
}

function clearAudioSearchStatus() {
  audioSearchStatus.classList.add('hidden');
  audioSearchStatus.textContent = '';
}

function handleProgressUpdate(payload) {
  const { phase, message } = payload;
  if (!message) return;
  if (phase === 'error') {
    showAudioStatus(message, 'error');
    return;
  }
  if (phase === 'download' || phase === 'prepare' || phase === 'done') {
    showAudioStatus(message, 'success');
  }
}

function resetAudioStepUi() {
  audioFoundNotice.classList.add('hidden');
  downloadAudioBtn.disabled = true;
  clearAudioStatus();
  clearAudioSearchStatus();
}

function setAudioControlsEnabled(enabled) {
  audioBusy = !enabled;
  downloadAudioBtn.disabled = !enabled || audioFoundNotice.classList.contains('hidden');
}

async function restoreLessonInput() {
  const session = await window.tbmDownloader?.getSession?.();
  if (session?.lessonInput) {
    lessonInput.value = session.lessonInput;
  }
}

function showLoginStep(clearCredentials = false) {
  hideAllSteps();
  stepLogin.classList.remove('hidden');
  subtitle.classList.remove('hidden');
  subtitle.textContent = tt('ui.login.subtitle');

  if (clearCredentials) {
    document.getElementById('username').value = '';
    document.getElementById('password').value = '';
    rememberLogin.checked = false;
  }

  lessonInput.value = '';
  updateLessonNextVisibility();
  if (successHideTimer) clearTimeout(successHideTimer);
  stepSuccess.textContent = tt('ui.lesson.authSuccess');
  stepSuccess.classList.remove('hidden');
}

function showLessonStep(fromAuth = false) {
  hideAllSteps();
  stepLesson.classList.remove('hidden');
  subtitle.classList.add('hidden');
  stepSuccess.classList.remove('step-success--error');
  if (fromAuth) {
    scheduleHideSuccessMessage();
  } else {
    stepSuccess.classList.add('hidden');
  }
  lessonInput.focus();
  updateLessonNextVisibility();
}

async function showAudioStep() {
  hideAllSteps();
  stepAudio.classList.remove('hidden');
  subtitle.classList.add('hidden');
  resetAudioStepUi();

  if (removeProgressListener) {
    removeProgressListener();
  }
  removeProgressListener = window.tbmDownloader.onDownloadProgress?.((progress) => {
    handleProgressUpdate(progress);
  });

  setAudioControlsEnabled(false);
  showAudioSearchStatus(tt('ui.audio.searching'), 'success');

  try {
    const result = await window.tbmDownloader.findAudio();
    clearAudioSearchStatus();

    if (result?.ok) {
      audioFoundNotice.classList.remove('hidden');
      downloadAudioBtn.disabled = false;
    } else {
      showAudioStatus(result?.message || tt('audio.findFailed'), 'error');
    }
  } catch (err) {
    clearAudioSearchStatus();
    showAudioStatus(err.message || tt('audio.findFailed'), 'error');
  } finally {
    setAudioControlsEnabled(true);
    if (!audioFoundNotice.classList.contains('hidden')) {
      downloadAudioBtn.disabled = false;
    }
  }
}

async function loadSavedSettings() {
  if (!window.tbmDownloader?.getSettings) return;

  const { settings, fileExists } = await window.tbmDownloader.getSettings();
  applyProxyToForm(settings.proxy);

  rememberLogin.checked = Boolean(settings.rememberLogin);
  if (settings.credentials) {
    document.getElementById('username').value = settings.credentials.username;
    document.getElementById('password').value = settings.credentials.password;
  }

  if (settings.locale) {
    window.TbmLocale?.setLocale(settings.locale);
  }
  applyLocale();
}

async function saveAuthSettings(username, password) {
  if (!window.tbmDownloader?.saveSettings) return;

  await window.tbmDownloader.saveSettings({
    rememberLogin: rememberLogin.checked,
    credentials: rememberLogin.checked ? { username, password } : null,
  });
}

async function handleLogout() {
  await window.tbmDownloader?.logout?.();
  showLoginStep(true);
}

const GITHUB_REPO_URL = 'https://github.com/Marfa/tobemagneticdownloader';
const GITHUB_RELEASES_URL = 'https://github.com/Marfa/tobemagneticdownloader/releases';

const updateNotice = document.getElementById('update-notice');
const helpBtn = document.getElementById('help-btn');
const helpModal = document.getElementById('help-modal');
const helpVersion = document.getElementById('help-version');
const helpGithubLink = document.getElementById('help-github-link');
const helpModalClose = document.getElementById('help-modal-close');
const helpModalBackdrop = document.getElementById('help-modal-backdrop');

function openHelpModal() {
  loadAppVersion();
  helpModal.classList.remove('hidden');
  helpModalClose.focus();
}

function closeHelpModal() {
  helpModal.classList.add('hidden');
  helpBtn.focus();
}

function loadAppVersion() {
  const version = window.tbmDownloader?.getVersion?.();
  helpVersion.textContent = version || '1.1.1';
}

function updateNoticeLabel() {
  if (!updateNotice || updateNotice.classList.contains('hidden')) return;
  const version = updateNotice.dataset.latestVersion;
  if (!version) return;
  const label = updateNotice.querySelector('.update-notice-label');
  const text = tt('ui.update.available', { version });
  if (label) label.textContent = text;
  else updateNotice.textContent = text;
  const aria = tt('ui.update.aria');
  updateNotice.setAttribute('aria-label', aria);
  updateNotice.title = aria;
}

async function checkAppUpdate() {
  if (!updateNotice || !window.tbmDownloader?.checkForUpdate) return;

  try {
    const result = await window.tbmDownloader.checkForUpdate();
    if (result.ok && result.updateAvailable && result.latestVersion) {
      updateNotice.dataset.latestVersion = result.latestVersion;
      updateNotice.classList.remove('hidden');
      updateNoticeLabel();
    }
  } catch (err) {
    console.error('checkForUpdate failed', err);
  }
}

if (updateNotice) {
  updateNotice.addEventListener('click', () => {
    window.tbmDownloader?.openExternal?.(GITHUB_RELEASES_URL);
  });
}

helpBtn.addEventListener('click', openHelpModal);
helpModalClose.addEventListener('click', closeHelpModal);
helpModalBackdrop.addEventListener('click', closeHelpModal);

helpGithubLink.addEventListener('click', () => {
  window.tbmDownloader?.openExternal?.(GITHUB_REPO_URL);
});

document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape' && !helpModal.classList.contains('hidden')) {
    closeHelpModal();
  }
});

function initFloatingButtons() {
  const langBtn = document.getElementById('lang-btn');
  if (langBtn) {
    langBtn.addEventListener('click', (event) => {
      event.preventDefault();
      event.stopPropagation();
      onLangButtonClick();
    });
  }
}

cacheI18nKeys();
initFloatingButtons();

if (!window.tbmDownloader?.login) {
  showStatus(tt('renderer.initError'), 'error');
  submitBtn.disabled = true;
}

loadSavedSettings();
loadAppVersion();
checkAppUpdate();

useProxy.addEventListener('change', () => {
  proxyFields.classList.toggle('hidden', !useProxy.checked);
  saveProxySettings();
});

proxyHost.addEventListener('change', saveProxySettings);
proxyPort.addEventListener('change', saveProxySettings);

inputValidation.bindLessonInput(lessonInput, updateLessonNextVisibility);

lessonNextBtn.addEventListener('click', async () => {
  const raw = lessonInput.value.trim();
  const check = resolveValidationMessage(inputValidation.validateLessonInput(raw));
  if (!check.ok) {
    stepSuccess.textContent = check.message;
    stepSuccess.classList.remove('hidden');
    stepSuccess.classList.add('step-success--error');
    if (successHideTimer) clearTimeout(successHideTimer);
    return;
  }
  stepSuccess.classList.remove('step-success--error');

  const result = await window.tbmDownloader.setLesson(raw);
  if (!result?.ok) {
    stepSuccess.textContent = result?.message || tt('renderer.courseUrlFailed');
    stepSuccess.classList.add('step-success--error');
    stepSuccess.classList.remove('hidden');
    if (successHideTimer) clearTimeout(successHideTimer);
    return;
  }
  stepSuccess.classList.remove('step-success--error');

  await showAudioStep();
});

lessonBackBtn.addEventListener('click', () => {
  showLoginStep(false);
});

audioBackBtn.addEventListener('click', async () => {
  await restoreLessonInput();
  showLessonStep(false);
});

downloadAudioBtn.addEventListener('click', async () => {
  clearAudioStatus();
  setAudioControlsEnabled(false);

  try {
    const result = await window.tbmDownloader.downloadAudio();
    if (result?.canceled) {
      return;
    }
    if (result?.ok) {
      showAudioStatus(result.message || tt('audio.downloadDone'), 'success');
    } else {
      showAudioStatus(result?.message || tt('renderer.downloadFailed'), 'error');
    }
  } catch (err) {
    showAudioStatus(err.message || tt('renderer.downloadError'), 'error');
  } finally {
    setAudioControlsEnabled(true);
    downloadAudioBtn.disabled = false;
  }
});

logoutBtn.addEventListener('click', handleLogout);
logoutBtnAudio.addEventListener('click', handleLogout);

function showStatus(message, type) {
  statusEl.textContent = message;
  statusEl.className = `status ${type}`;
  statusEl.classList.remove('hidden');
}

function clearStatus() {
  statusEl.classList.add('hidden');
  statusEl.textContent = '';
}

form.addEventListener('submit', async (event) => {
  event.preventDefault();
  clearStatus();

  const username = document.getElementById('username').value;
  const password = document.getElementById('password').value;
  const proxy = getProxyFromForm();

  if (proxy.enabled && (!proxy.host || !proxy.port)) {
    showStatus(tt('renderer.proxyRequired'), 'error');
    return;
  }

  await saveProxySettings();

  submitBtn.disabled = true;

  if (!window.tbmDownloader?.login) {
    showStatus(tt('renderer.initError'), 'error');
    submitBtn.disabled = false;
    return;
  }

  try {
    const result = await window.tbmDownloader.login({ username, password, proxy });
    if (result.success) {
      await saveAuthSettings(username, password);
      showLessonStep(true);
    } else {
      showStatus(result.message || tt('renderer.authFailed'), 'error');
    }
  } catch (err) {
    showStatus(err.message || tt('renderer.unknownError'), 'error');
  } finally {
    submitBtn.disabled = false;
  }
});
