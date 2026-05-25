const LOCALES = ['ru', 'en'];

const messages = {
  ru: {
    'ui.app.title': 'To Be Magnetic',
    'ui.app.tagline': 'Downloader',
    'ui.login.subtitle': 'Вход в аккаунт To Be Magnetic',
    'ui.login.username': 'Email',
    'ui.login.password': 'Пароль',
    'ui.login.remember': 'Запомнить email и пароль',
    'ui.login.useProxy': 'Использовать SOCKS5 прокси',
    'ui.login.proxyIp': 'IP',
    'ui.login.proxyPort': 'Порт',
    'ui.login.proxyIpPlaceholder': 'IP прокси',
    'ui.login.proxyPortPlaceholder': 'Порт',
    'ui.login.submit': 'Войти',
    'ui.lesson.authSuccess': 'Вход выполнен.',
    'ui.lesson.urlLabel': 'Ссылка на урок',
    'ui.lesson.urlPlaceholder':
      'https://login.tobemagnetic.com/products/…/categories/…/posts/…',
    'ui.lesson.next': 'Далее',
    'ui.lesson.back': 'Назад',
    'ui.lesson.logout': 'Выход',
    'ui.audio.found': 'Аудио найдено',
    'ui.audio.searching': 'Поиск аудио на странице урока…',
    'ui.audio.download': 'Скачать',
    'ui.audio.back': 'Назад',
    'ui.audio.logout': 'Выход',
    'ui.help.about': 'О программе',
    'ui.help.close': 'Закрыть',
    'ui.help.version': 'Версия:',
    'ui.lang.switchToEn': 'EN',
    'ui.lang.switchToRu': 'RU',
    'ui.lang.switchAriaToEn': 'Переключить на английский',
    'ui.lang.switchAriaToRu': 'Переключить на русский',
    'ui.update.available': 'Доступна версия {version}',
    'ui.update.aria': 'Открыть страницу загрузки новой версии',
    'validation.courseUrlRequired': 'Укажите ссылку на урок.',
    'validation.urlProtocol': 'Ссылка должна начинаться с http:// или https://',
    'validation.courseUrlInvalid': 'Не удалось разобрать ссылку. Проверьте адрес.',
    'renderer.proxyRequired': 'Укажите IP и порт SOCKS5.',
    'renderer.initError':
      'Не удалось подключить интерфейс. Полностью закройте программу и откройте снова.',
    'renderer.authFailed': 'Ошибка входа.',
    'renderer.unknownError': 'Неизвестная ошибка.',
    'renderer.courseUrlFailed': 'Не удалось сохранить ссылку на урок.',
    'renderer.downloadCanceled': 'Скачивание отменено.',
    'renderer.downloadFailed': 'Не удалось скачать аудио.',
    'renderer.downloadError': 'Ошибка скачивания.',
    'session.courseUrlInvalid':
      'Укажите полную ссылку на урок (http:// или https://).',
    'auth.proxyInvalid': 'Укажите IP и порт SOCKS5 (1–65535).',
    'auth.credentialsRequired': 'Укажите email и пароль.',
    'auth.formNotFound':
      'Не удалось найти форму входа. Проверьте доступ к сайту и настройки прокси.',
    'auth.cloudflareBlocked':
      'Cloudflare заблокировал вход. Включите SOCKS5-прокси и повторите попытку.',
    'auth.invalidCredentials': 'Неверный email или пароль.',
    'auth.sessionFailed': 'Не удалось сохранить сессию. Попробуйте войти снова.',
    'auth.success': 'Вход выполнен.',
    'auth.networkError': 'Ошибка сети: {detail}. Проверьте подключение{proxyHint}.',
    'auth.networkErrorProxyHint': ' и настройки прокси',
    'auth.timeout': 'Таймаут: {detail}',
    'auth.timeoutDetailLogin': 'вход',
    'auth.timeoutDetailCoursePage': 'страница урока',
    'auth.unknown': 'Неизвестная ошибка входа.',
    'main.loginRequired': 'Сначала выполните вход.',
    'main.courseUrlRequired': 'Не указана ссылка на урок.',
    'main.folderDialogTitle': 'Сохранить аудио',
    'main.prepareDownload': 'Подготовка к скачиванию…',
    'main.downloadError': 'Ошибка при скачивании.',
    'audio.found': 'Аудио найдено',
    'audio.searching': 'Поиск аудио…',
    'audio.findFailed': 'Не удалось найти аудио на странице урока.',
    'audio.mp3NotFound': 'На странице урока не найден аудиофайл.',
    'audio.notFoundYet': 'Сначала найдите аудио на странице урока.',
    'audio.pageHttpError': 'Страница урока недоступна (HTTP {status}).',
    'audio.pageBlocked': 'Доступ к странице урока заблокирован.',
    'audio.sessionExpired': 'Сессия истекла. Выйдите и войдите снова.',
    'audio.downloading': 'Скачивание…',
    'audio.downloadDone': 'Файл сохранён.',
    'audio.htmlInsteadOfMp3':
      'Сервер вернул страницу вместо аудио. Проверьте вход и ссылку.',
    'audio.fileTooSmall':
      'Файл слишком маленький ({size}). Проверьте ссылку и прокси.',
    'audio.httpDownloadError': 'HTTP {status} при скачивании.',
    'audio.downloadProgress': 'Скачивание… {percent}% ({received} / {total})',
    'audio.downloadProgressBytes': 'Скачивание… {received}',
    'bytes.unit': '{n} Б',
    'bytes.kb': '{n} КБ',
    'bytes.mb': '{n} МБ',
  },
  en: {
    'ui.app.title': 'To Be Magnetic',
    'ui.app.tagline': 'Downloader',
    'ui.login.subtitle': 'Sign in to your To Be Magnetic account',
    'ui.login.username': 'Email',
    'ui.login.password': 'Password',
    'ui.login.remember': 'Remember email and password',
    'ui.login.useProxy': 'Use SOCKS5 proxy',
    'ui.login.proxyIp': 'IP',
    'ui.login.proxyPort': 'Port',
    'ui.login.proxyIpPlaceholder': 'Proxy IP',
    'ui.login.proxyPortPlaceholder': 'Port',
    'ui.login.submit': 'Sign in',
    'ui.lesson.authSuccess': 'Signed in successfully.',
    'ui.lesson.urlLabel': 'Lesson URL',
    'ui.lesson.urlPlaceholder':
      'https://login.tobemagnetic.com/products/…/categories/…/posts/…',
    'ui.lesson.next': 'Next',
    'ui.lesson.back': 'Back',
    'ui.lesson.logout': 'Sign out',
    'ui.audio.found': 'Audio found',
    'ui.audio.searching': 'Searching for audio on the lesson page…',
    'ui.audio.download': 'Download',
    'ui.audio.back': 'Back',
    'ui.audio.logout': 'Sign out',
    'ui.help.about': 'About',
    'ui.help.close': 'Close',
    'ui.help.version': 'Version:',
    'ui.lang.switchToEn': 'EN',
    'ui.lang.switchToRu': 'RU',
    'ui.lang.switchAriaToEn': 'Switch to English',
    'ui.lang.switchAriaToRu': 'Switch to Russian',
    'ui.update.available': 'Version {version} available',
    'ui.update.aria': 'Open the new version download page',
    'validation.courseUrlRequired': 'Enter the lesson URL.',
    'validation.urlProtocol': 'URL must start with http:// or https://',
    'validation.courseUrlInvalid': 'Could not parse the URL. Check the address.',
    'renderer.proxyRequired': 'Enter SOCKS5 proxy IP and port.',
    'renderer.initError':
      'Could not connect the UI. Quit completely and open the app again.',
    'renderer.authFailed': 'Sign-in failed.',
    'renderer.unknownError': 'Unknown error.',
    'renderer.courseUrlFailed': 'Could not save the lesson URL.',
    'renderer.downloadCanceled': 'Download canceled.',
    'renderer.downloadFailed': 'Could not download audio.',
    'renderer.downloadError': 'Download error.',
    'session.courseUrlInvalid':
      'Enter the full lesson URL (http:// or https://).',
    'auth.proxyInvalid': 'Enter SOCKS5 proxy IP and port (1–65535).',
    'auth.credentialsRequired': 'Enter email and password.',
    'auth.formNotFound':
      'Could not find the sign-in form. Check site access and proxy settings.',
    'auth.cloudflareBlocked':
      'Cloudflare blocked sign-in. Enable a SOCKS5 proxy and try again.',
    'auth.invalidCredentials': 'Invalid email or password.',
    'auth.sessionFailed': 'Could not save the session. Try signing in again.',
    'auth.success': 'Signed in successfully.',
    'auth.networkError': 'Network error: {detail}. Check your connection{proxyHint}.',
    'auth.networkErrorProxyHint': ' and proxy settings',
    'auth.timeout': 'Timeout: {detail}',
    'auth.timeoutDetailLogin': 'sign-in',
    'auth.timeoutDetailCoursePage': 'lesson page',
    'auth.unknown': 'Unknown sign-in error.',
    'main.loginRequired': 'Sign in first.',
    'main.courseUrlRequired': 'Lesson URL is not set.',
    'main.folderDialogTitle': 'Save audio file',
    'main.prepareDownload': 'Preparing download…',
    'main.downloadError': 'Error while downloading.',
    'audio.found': 'Audio found',
    'audio.searching': 'Searching for audio…',
    'audio.findFailed': 'Could not find audio on the lesson page.',
    'audio.mp3NotFound': 'No audio file found on the lesson page.',
    'audio.notFoundYet': 'Find audio on the lesson page first.',
    'audio.pageHttpError': 'Lesson page unavailable (HTTP {status}).',
    'audio.pageBlocked': 'Access to the lesson page is blocked.',
    'audio.sessionExpired': 'Session expired. Sign out and sign in again.',
    'audio.downloading': 'Downloading…',
    'audio.downloadDone': 'File saved.',
    'audio.htmlInsteadOfMp3':
      'Server returned a page instead of audio. Check sign-in and the URL.',
    'audio.fileTooSmall':
      'File is too small ({size}). Check the URL and proxy.',
    'audio.httpDownloadError': 'HTTP {status} while downloading.',
    'audio.downloadProgress': 'Downloading… {percent}% ({received} / {total})',
    'audio.downloadProgressBytes': 'Downloading… {received}',
    'bytes.unit': '{n} B',
    'bytes.kb': '{n} KB',
    'bytes.mb': '{n} MB',
  },
};

function normalizeLocale(locale) {
  return locale === 'en' ? 'en' : 'ru';
}

function interpolate(str, params) {
  let result = str;
  for (const [name, value] of Object.entries(params)) {
    const token = `{${name}}`;
    result = result.split(token).join(String(value ?? ''));
  }
  return result;
}

function translate(key, locale, params = {}) {
  const loc = normalizeLocale(locale);
  const safeParams = params && typeof params === 'object' ? params : {};
  const table = messages[loc] || messages.ru;
  let str = table[key] ?? messages.ru[key];
  if (str === undefined) return key;
  return interpolate(str, safeParams);
}

module.exports = {
  LOCALES,
  messages,
  normalizeLocale,
  translate,
};
